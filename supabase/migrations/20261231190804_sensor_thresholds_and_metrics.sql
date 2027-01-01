alter table public.profiles
  add column birth_date date;

alter table public.devices
  add column bpm_min smallint,
  add column bpm_max smallint;

alter table public.devices
  add constraint devices_bpm_min_range
    check (bpm_min is null or bpm_min between 0 and 300),
  add constraint devices_bpm_max_range
    check (bpm_max is null or bpm_max between 1 and 300),
  add constraint devices_bpm_threshold_order
    check (bpm_min is null or bpm_max is null or bpm_min < bpm_max);

grant update (bpm_min, bpm_max) on public.devices to authenticated;

drop policy if exists "Users can update their own device thresholds" on public.devices;
create policy "Users can update their own device thresholds"
  on public.devices for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

alter table public.sensor_readings
  add column recorded_at timestamptz,
  add column bpm smallint generated always as (
    nullif(payload ->> 'bpm', '')::smallint
  ) stored,
  add column latitude double precision generated always as (
    nullif(payload ->> 'lat', '')::double precision
  ) stored,
  add column longitude double precision generated always as (
    nullif(payload ->> 'lng', '')::double precision
  ) stored,
  add column battery smallint generated always as (
    nullif(payload ->> 'battery', '')::smallint
  ) stored,
  add column buzzer boolean generated always as (
    nullif(payload ->> 'buzzer', '')::boolean
  ) stored;

alter table public.sensor_readings
  add constraint sensor_readings_bpm_range
    check (bpm is null or bpm between 0 and 300),
  add constraint sensor_readings_latitude_range
    check (latitude is null or latitude between -90 and 90),
  add constraint sensor_readings_longitude_range
    check (longitude is null or longitude between -180 and 180),
  add constraint sensor_readings_battery_range
    check (battery is null or battery between 0 and 100);

create index if not exists idx_sensor_readings_device_received
  on public.sensor_readings (device_id, received_at desc, id desc);

comment on column public.devices.bpm_max is
  'Optional per-device override; NULL uses 85% of the estimated maximum heart rate from the profile birth date.';

create or replace function public.ingest_sensor_reading(
  p_device_id text,
  p_payload jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  device_owner_id uuid;
  reading_id bigint;
  recorded_at_value timestamptz;
  numeric_value numeric;
begin
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception using
      errcode = '22023',
      message = 'Payload sensor harus berupa objek JSON.';
  end if;

  if p_payload ? 'bpm' then
    if jsonb_typeof(p_payload -> 'bpm') <> 'number' then
      raise exception using errcode = '22023', message = 'Payload bpm harus berupa angka.';
    end if;
    numeric_value := (p_payload ->> 'bpm')::numeric;
    if numeric_value < 0 or numeric_value > 300 or numeric_value <> trunc(numeric_value) then
      raise exception using errcode = '22023', message = 'Nilai bpm harus bilangan bulat antara 0 dan 300.';
    end if;
  end if;

  if p_payload ? 'lat' then
    if jsonb_typeof(p_payload -> 'lat') <> 'number' then
      raise exception using errcode = '22023', message = 'Payload lat harus berupa angka.';
    end if;
    numeric_value := (p_payload ->> 'lat')::numeric;
    if numeric_value < -90 or numeric_value > 90 then
      raise exception using errcode = '22023', message = 'Nilai lat harus antara -90 dan 90.';
    end if;
  end if;

  if p_payload ? 'lng' then
    if jsonb_typeof(p_payload -> 'lng') <> 'number' then
      raise exception using errcode = '22023', message = 'Payload lng harus berupa angka.';
    end if;
    numeric_value := (p_payload ->> 'lng')::numeric;
    if numeric_value < -180 or numeric_value > 180 then
      raise exception using errcode = '22023', message = 'Nilai lng harus antara -180 dan 180.';
    end if;
  end if;

  if p_payload ? 'battery' then
    if jsonb_typeof(p_payload -> 'battery') <> 'number' then
      raise exception using errcode = '22023', message = 'Payload battery harus berupa angka.';
    end if;
    numeric_value := (p_payload ->> 'battery')::numeric;
    if numeric_value < 0 or numeric_value > 100 or numeric_value <> trunc(numeric_value) then
      raise exception using errcode = '22023', message = 'Nilai battery harus bilangan bulat antara 0 dan 100.';
    end if;
  end if;

  if p_payload ? 'buzzer' and jsonb_typeof(p_payload -> 'buzzer') <> 'boolean' then
    raise exception using errcode = '22023', message = 'Payload buzzer harus berupa boolean.';
  end if;

  if p_payload ? 'recorded_at' then
    if jsonb_typeof(p_payload -> 'recorded_at') <> 'string'
      or (p_payload ->> 'recorded_at') !~ '(Z|[+-][0-9]{2}:[0-9]{2})$' then
      raise exception using
        errcode = '22023',
        message = 'Payload recorded_at harus berupa timestamp dengan zona waktu.';
    end if;
    recorded_at_value := (p_payload ->> 'recorded_at')::timestamptz;
  end if;

  select owner_id into device_owner_id
  from public.devices
  where device_id = p_device_id;

  if not found then
    return null;
  end if;

  insert into public.sensor_readings (device_id, owner_id, recorded_at, payload)
  values (p_device_id, device_owner_id, recorded_at_value, p_payload)
  returning id into reading_id;

  return reading_id;
end;
$$;

revoke all on function public.ingest_sensor_reading(text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_sensor_reading(text, jsonb) to service_role;

create or replace function public.get_effective_device_thresholds(p_device_id text)
returns table (device_id text, bpm_min smallint, bpm_max smallint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  selected_device_id text;
  minimum_bpm smallint;
  maximum_override smallint;
  profile_birth_date date;
  effective_maximum smallint;
begin
  select d.device_id, d.bpm_min, d.bpm_max, p.birth_date
    into selected_device_id, minimum_bpm, maximum_override, profile_birth_date
  from public.devices as d
  left join public.profiles as p on p.id = d.owner_id
  where d.device_id = p_device_id;

  if not found then
    return;
  end if;

  if profile_birth_date > current_date then
    raise exception using
      errcode = '22023',
      message = 'Tanggal lahir profil tidak boleh berada di masa depan.';
  end if;

  effective_maximum := maximum_override;
  if effective_maximum is null and profile_birth_date is not null then
    effective_maximum := round(
      0.85 * (220 - extract(year from age(current_date, profile_birth_date)))
    )::smallint;
  end if;

  if minimum_bpm is not null
    and effective_maximum is not null
    and minimum_bpm >= effective_maximum then
    raise exception using
      errcode = '22023',
      message = 'Ambang bpm_min harus lebih rendah dari bpm_max efektif.';
  end if;

  return query select selected_device_id, minimum_bpm, effective_maximum;
end;
$$;

revoke all on function public.get_effective_device_thresholds(text) from public, anon, authenticated;
grant execute on function public.get_effective_device_thresholds(text) to service_role;
