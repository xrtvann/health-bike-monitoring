create or replace function public.validate_profile_account_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.name := btrim(new.name);

  if new.name is null
    or char_length(btrim(new.name)) < 1
    or char_length(btrim(new.name)) > 100 then
    raise exception using
      errcode = '22023',
      message = 'Nama wajib diisi dan maksimal 100 karakter.';
  end if;

  if new.birth_date is null then
    raise exception using
      errcode = '22023',
      message = 'Tanggal lahir wajib diisi.';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_profile_account_fields() from public, anon, authenticated;

revoke update on public.profiles from authenticated;
grant update (name, birth_date) on public.profiles to authenticated;

drop trigger if exists validate_profile_account_fields on public.profiles;
create trigger validate_profile_account_fields
  before insert or update on public.profiles
  for each row execute function public.validate_profile_account_fields();
