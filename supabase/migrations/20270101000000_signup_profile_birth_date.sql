create or replace function public.validate_profile_birth_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is not null and new.birth_date > current_date - interval '1 year' then
    raise exception using
      errcode = '22023',
      message = 'Usia harus minimal 1 tahun.';
  end if;

  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_birth_date text;
begin
  profile_birth_date := nullif(new.raw_user_meta_data ->> 'birth_date', '');
  if profile_birth_date is null then
    raise exception using
      errcode = '22023',
      message = 'Tanggal lahir wajib diisi.';
  end if;

  insert into public.profiles (id, name, birth_date)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    profile_birth_date::date
  );
  return new;
end;
$$;
