-- Esquema inicial para Supabase (PostgreSQL).
-- Este archivo prepara la base de datos compartida utilizada por la aplicación web.
-- Ejecutar en Supabase SQL Editor después de crear el proyecto.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 32),
  riot_id text,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'player' check (role in ('player', 'admin', 'organizer', 'moderator'))
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 32),
  mode text not null check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5')),
  captain_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 80),
  description text not null default '',
  mode text not null check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5')),
  status text not null default 'Abierto' check (status in ('Abierto', 'En curso', 'Finalizado', 'Cancelado')),
  capacity integer not null check (capacity >= 2 and capacity <= 256),
  start_date date,
  registration_deadline timestamptz,
  prize text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.tournament_registrations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  player_id uuid references public.profiles(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  status text not null default 'Confirmada' check (status in ('Pendiente', 'Confirmada', 'Rechazada', 'Retirada')),
  registered_at timestamptz not null default now(),
  constraint registration_one_participant check ((player_id is not null and team_id is null) or (player_id is null and team_id is not null))
);

create unique index if not exists unique_player_tournament
  on public.tournament_registrations(tournament_id, player_id) where player_id is not null;
create unique index if not exists unique_team_tournament
  on public.tournament_registrations(tournament_id, team_id) where team_id is not null;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  round_number integer not null default 1 check (round_number > 0),
  participant_a text not null,
  participant_b text not null,
  score_a integer,
  score_b integer,
  winner text,
  status text not null default 'Programado' check (status in ('Programado', 'Pendiente de confirmación', 'Confirmado', 'En disputa', 'Finalizado')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role in ('admin', 'organizer', 'moderator')
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_registrations enable row level security;
alter table public.matches enable row level security;

-- Perfiles: lectura pública comunitaria; cada usuario modifica solo su perfil.
drop policy if exists "profiles are viewable" on public.profiles;
create policy "profiles are viewable" on public.profiles for select using (true);
drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "users update own profile or admins" on public.profiles;
create policy "users update own profile or admins" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- Roles: cada usuario puede consultar su rol; solo un administrador puede administrar roles.
drop policy if exists "read own role or admin" on public.user_roles;
create policy "read own role or admin" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
drop policy if exists "admins manage roles" on public.user_roles;
create policy "admins manage roles" on public.user_roles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Equipos y miembros.
drop policy if exists "teams are viewable" on public.teams;
create policy "teams are viewable" on public.teams for select using (true);
drop policy if exists "captain creates team" on public.teams;
create policy "captain creates team" on public.teams for insert to authenticated with check (captain_id = auth.uid());
drop policy if exists "captain or admin updates team" on public.teams;
create policy "captain or admin updates team" on public.teams for update to authenticated using (captain_id = auth.uid() or public.is_admin()) with check (captain_id = auth.uid() or public.is_admin());
drop policy if exists "captain or admin deletes team" on public.teams;
create policy "captain or admin deletes team" on public.teams for delete to authenticated using (captain_id = auth.uid() or public.is_admin());
drop policy if exists "team members viewable" on public.team_members;
create policy "team members viewable" on public.team_members for select using (true);
drop policy if exists "captain or admin adds members" on public.team_members;
create policy "captain or admin adds members" on public.team_members for insert to authenticated with check (public.is_admin() or exists (select 1 from public.teams t where t.id = team_id and t.captain_id = auth.uid()));
drop policy if exists "captain or admin removes members" on public.team_members;
create policy "captain or admin removes members" on public.team_members for delete to authenticated using (public.is_admin() or exists (select 1 from public.teams t where t.id = team_id and t.captain_id = auth.uid()));

-- Torneos: cualquiera puede consultar; solo administración puede crear/modificar/eliminar.
drop policy if exists "tournaments are viewable" on public.tournaments;
create policy "tournaments are viewable" on public.tournaments for select using (true);
drop policy if exists "admins manage tournaments" on public.tournaments;
create policy "admins manage tournaments" on public.tournaments for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Inscripciones: consulta pública; el jugador se inscribe a sí mismo y el capitán inscribe a su equipo.
drop policy if exists "registrations are viewable" on public.tournament_registrations;
create policy "registrations are viewable" on public.tournament_registrations for select using (true);
drop policy if exists "participants create registrations" on public.tournament_registrations;
create policy "participants create registrations" on public.tournament_registrations for insert to authenticated with check (
  public.is_admin() or player_id = auth.uid() or exists (
    select 1 from public.teams t where t.id = team_id and t.captain_id = auth.uid()
  )
);
drop policy if exists "admins or owners manage registrations" on public.tournament_registrations;
create policy "admins or owners manage registrations" on public.tournament_registrations for update to authenticated using (
  public.is_admin() or player_id = auth.uid() or exists (select 1 from public.teams t where t.id = team_id and t.captain_id = auth.uid())
) with check (public.is_admin());
drop policy if exists "admins remove registrations" on public.tournament_registrations;
create policy "admins remove registrations" on public.tournament_registrations for delete to authenticated using (public.is_admin());

-- Los resultados y enfrentamientos los modifica únicamente la administración en esta primera etapa.
drop policy if exists "matches are viewable" on public.matches;
create policy "matches are viewable" on public.matches for select using (true);
drop policy if exists "admins manage matches" on public.matches;
create policy "admins manage matches" on public.matches for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Después de registrar al primer usuario en Supabase Auth, asígnale administración manualmente:
-- insert into public.user_roles (user_id, role)
-- select id, 'admin' from auth.users where email = 'tu-correo@ejemplo.com'
-- on conflict (user_id) do update set role = 'admin';


-- Corregir también instalaciones donde la tabla ya existía con el CHECK anterior.
alter table public.teams drop constraint if exists teams_mode_check;
alter table public.teams add constraint teams_mode_check check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5'));

-- Crear automáticamente el perfil y el rol al registrarse mediante Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_display_name text;
begin
  v_display_name := left(coalesce(
    nullif(btrim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Jugador'
  ), 32);
  if char_length(v_display_name) < 2 then
    v_display_name := 'Jugador';
  end if;

  insert into public.profiles (id, display_name, riot_id)
  values (new.id, v_display_name, nullif(btrim(new.raw_user_meta_data->>'riot_id'), ''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'player')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
