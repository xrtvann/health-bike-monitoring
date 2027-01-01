create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select, update on public.profiles to authenticated;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table if not exists public.devices (
  device_id text primary key check (device_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  created_at timestamptz not null default now(),
  unique (device_id, owner_id)
);

alter table public.devices enable row level security;

revoke all on public.devices from anon, authenticated;
grant select on public.devices to authenticated;

drop policy if exists "Users can view their own devices" on public.devices;
create policy "Users can view their own devices"
  on public.devices for select to authenticated
  using ((select auth.uid()) = owner_id);

create table if not exists public.sensor_readings (
  id bigint generated always as identity primary key,
  device_id text not null,
  owner_id uuid not null,
  received_at timestamptz not null default now(),
  payload jsonb not null,
  foreign key (device_id, owner_id)
    references public.devices (device_id, owner_id)
    on delete cascade
);

create index if not exists idx_sensor_readings_owner_received
  on public.sensor_readings (owner_id, received_at desc, id desc);

alter table public.sensor_readings enable row level security;

revoke all on public.sensor_readings from anon, authenticated;
grant select on public.sensor_readings to authenticated;

drop policy if exists "Users can view their own sensor readings" on public.sensor_readings;
create policy "Users can view their own sensor readings"
  on public.sensor_readings for select to authenticated
  using ((select auth.uid()) = owner_id);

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
begin
  select owner_id into device_owner_id
  from public.devices
  where device_id = p_device_id;

  if not found then
    return null;
  end if;

  insert into public.sensor_readings (device_id, owner_id, payload)
  values (p_device_id, device_owner_id, p_payload)
  returning id into reading_id;

  return reading_id;
end;
$$;

revoke all on function public.ingest_sensor_reading(text, jsonb) from public, anon, authenticated;
grant execute on function public.ingest_sensor_reading(text, jsonb) to service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'sensor_readings'
    ) then
    alter publication supabase_realtime add table public.sensor_readings;
  end if;
end
$$;
