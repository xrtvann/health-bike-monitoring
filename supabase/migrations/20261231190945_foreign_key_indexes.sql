drop index if exists public.idx_sensor_readings_device_received;

create index if not exists idx_sensor_readings_device_owner_received
  on public.sensor_readings (device_id, owner_id, received_at desc, id desc);

create index if not exists idx_devices_owner_id
  on public.devices (owner_id);
