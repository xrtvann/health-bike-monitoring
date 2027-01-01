create or replace function public.validate_profile_birth_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is not null and new.birth_date > current_date then
    raise exception using
      errcode = '22023',
      message = 'Tanggal lahir tidak boleh berada di masa depan.';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_profile_birth_date() from public, anon, authenticated;

drop trigger if exists validate_profile_birth_date on public.profiles;
create trigger validate_profile_birth_date
  before insert or update on public.profiles
  for each row execute function public.validate_profile_birth_date();
