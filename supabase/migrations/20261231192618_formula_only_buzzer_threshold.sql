drop function public.get_effective_device_thresholds(text);

drop policy if exists "Users can update their own device thresholds" on public.devices;
revoke update (bpm_min, bpm_max) on public.devices from authenticated;

alter table public.devices
  drop constraint devices_bpm_threshold_order,
  drop constraint devices_bpm_min_range,
  drop constraint devices_bpm_max_range,
  drop column bpm_min,
  drop column bpm_max;

create function public.get_effective_device_thresholds(p_device_id text)
returns table (device_id text, bpm_threshold numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  selected_device_id text;
  profile_birth_date date;
  threshold_value numeric;
begin
  select d.device_id, p.birth_date
    into selected_device_id, profile_birth_date
  from public.devices as d
  left join public.profiles as p on p.id = d.owner_id
  where d.device_id = p_device_id;

  if not found then
    return;
  end if;

  if profile_birth_date is null then
    return query select selected_device_id, null::numeric;
    return;
  end if;

  if profile_birth_date > current_date then
    raise exception using
      errcode = '22023',
      message = 'Tanggal lahir profil tidak boleh berada di masa depan.';
  end if;

  threshold_value := 0.85 * (
    220 - extract(year from age(current_date, profile_birth_date))
  );

  return query select selected_device_id, threshold_value;
end;
$$;

comment on function public.get_effective_device_thresholds(text) is
  'Returns the exact 85% of estimated maximum heart rate; activate the buzzer only when BPM is greater than bpm_threshold.';

revoke all on function public.get_effective_device_thresholds(text) from public, anon, authenticated;
grant execute on function public.get_effective_device_thresholds(text) to service_role;
