-- Ejecutar UNA VEZ en Supabase SQL Editor sobre el esquema ya creado.
-- No borra registros ni elimina tablas.

-- Corrige la restricción de modalidades de equipos que estaba mal definida.
alter table public.teams drop constraint if exists teams_mode_check;
alter table public.teams
  add constraint teams_mode_check
  check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5'));

-- Al crear una cuenta en Supabase Auth, crear su perfil y rol inicial.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, riot_id)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(coalesce(new.email,''),'@',1)),
    nullif(new.raw_user_meta_data->>'riot_id','')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'player')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
