-- ============================================================
-- VALORANT COMMUNITY · CONFIGURACIÓN COMPLETA DE SUPABASE
-- Ejecutar en Supabase > SQL Editor.
-- Instalación nueva o existente. No elimina tablas ni registros.
-- Modalidades válidas: 1 vs 1, 2 vs 2, 3 vs 3, 4 vs 4 y 5 vs 5.
-- ============================================================



-- ==================== 01 · esquema principal ====================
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



-- ==================== 02 · perfiles y avatares ====================
-- VALORANT COMMUNITY: ampliación de perfiles personales
-- Ejecutar una sola vez en Supabase > SQL Editor.

alter table public.profiles
  add column if not exists bio text not null default '',
  add column if not exists location text not null default '',
  add column if not exists favorite_agent text not null default '',
  add column if not exists social_link text not null default '';

-- La lectura pública ya está contemplada en la política "profiles are viewable".
-- El usuario autenticado solo puede modificar su propio perfil mediante RLS.
grant select on table public.profiles to anon, authenticated;
grant insert, update on table public.profiles to authenticated;

-- Bucket público para mostrar avatares. La subida y modificación sí requieren sesión.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuario solo puede subir, reemplazar o borrar archivos dentro de su carpeta UUID.
drop policy if exists "Users upload own profile avatar" on storage.objects;
create policy "Users upload own profile avatar"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users update own profile avatar" on storage.objects;
create policy "Users update own profile avatar"
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Users delete own profile avatar" on storage.objects;
create policy "Users delete own profile avatar"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);



-- ==================== 03 · modalidades de equipos 1vs1 a 5vs5 ====================
-- Permitir también equipos individuales 1 vs 1.
-- No elimina equipos ni integrantes existentes.
alter table public.teams
  drop constraint if exists teams_mode_check;

alter table public.teams
  add constraint teams_mode_check
  check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5'));



-- ==================== 04 · clips y almacenamiento ====================
-- VALORANT COMMUNITY: BÓVEDA DE CLIPS (Clutch & Chaos)
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- Requiere que ya exista el esquema base (tablas tournaments, user_roles y la función public.is_admin()).

-- ============================================================
-- 1) Tabla de clips
--    category: 'honor'     = Momentos de honor en el torneo
--              'divertido' = Momentos divertidos
-- ============================================================
create table if not exists public.clips (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 3 and 80),
  description   text not null default '' check (char_length(description) <= 300),
  category      text not null check (category in ('honor', 'divertido')),
  video_path    text not null,                    -- ruta dentro del bucket 'tournament-clips'
  video_url     text not null,                    -- URL pública del video
  tournament_id uuid references public.tournaments(id) on delete set null,
  player_tag    text not null default '' check (char_length(player_tag) <= 60),
  created_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);

create index if not exists clips_category_created_idx on public.clips (category, created_at desc);
create index if not exists clips_tournament_idx on public.clips (tournament_id);

-- ============================================================
-- 2) Seguridad (RLS): todos ven los clips, solo admins los gestionan
-- ============================================================
alter table public.clips enable row level security;

drop policy if exists "clips are viewable" on public.clips;
create policy "clips are viewable"
on public.clips for select
using (true);

drop policy if exists "admins insert clips" on public.clips;
create policy "admins insert clips"
on public.clips for insert to authenticated
with check (public.is_admin());

drop policy if exists "admins update clips" on public.clips;
create policy "admins update clips"
on public.clips for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admins delete clips" on public.clips;
create policy "admins delete clips"
on public.clips for delete to authenticated
using (public.is_admin());

grant select on table public.clips to anon, authenticated;
grant insert, update, delete on table public.clips to authenticated;

-- ============================================================
-- 3) Bucket de videos (público para reproducir; subida solo admins)
--    Límite: 50 MB por video (tope del plan gratuito de Supabase).
--    Si tu proyecto está en un plan de pago y aumentaste el límite global
--    en Storage > Settings, puedes subir este valor (en bytes).
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tournament-clips', 'tournament-clips', true, 52428800,
        array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins upload clip videos" on storage.objects;
create policy "Admins upload clip videos"
on storage.objects for insert to authenticated
with check (bucket_id = 'tournament-clips' and public.is_admin());

drop policy if exists "Admins update clip videos" on storage.objects;
create policy "Admins update clip videos"
on storage.objects for update to authenticated
using (bucket_id = 'tournament-clips' and public.is_admin())
with check (bucket_id = 'tournament-clips' and public.is_admin());

drop policy if exists "Admins delete clip videos" on storage.objects;
create policy "Admins delete clip videos"
on storage.objects for delete to authenticated
using (bucket_id = 'tournament-clips' and public.is_admin());



-- ==================== 05 · comentarios y moderación administrativa ====================
-- VALORANT COMMUNITY: políticas seguras y moderación de comentarios.
-- Ejecutar completo en Supabase > SQL Editor. Es idempotente.

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 2 and 1000),
  status text not null default 'published' check (status in ('published','pending','rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists community_comments_published_created_idx
  on public.community_comments(created_at desc) where status='published';
create index if not exists community_comments_status_created_idx
  on public.community_comments(status, created_at desc);

create or replace function public.flag_offensive_community_comment()
returns trigger
language plpgsql
set search_path=public
as $$
declare normalized text;
begin
  normalized := lower(coalesce(new.content,''));
  if normalized ~ '(^|[^a-záéíóúüñ0-9])(puto|puta|putos|putas|mierda|mierdas|cabrón|cabrones|imbécil|imbeciles|estúpido|estupida|idiota|idiotas|pendejo|pendeja|maricón|maricones|conchatumadre|concha[[:space:]]+de[[:space:]]+tu[[:space:]]+madre|hijo[[:space:]]+de[[:space:]]+puta|hdp|ctm|csm)([^a-záéíóúüñ0-9]|$)'
     or normalized ~ '(ojalá[[:space:]]+te[[:space:]]+mueras|te[[:space:]]+voy[[:space:]]+a[[:space:]]+matar)' then
    new.status := 'pending';
  else
    new.status := 'published';
  end if;
  new.reviewed_by := null;
  new.reviewed_at := null;
  return new;
end;
$$;

drop trigger if exists community_comment_moderation_trigger on public.community_comments;
create trigger community_comment_moderation_trigger
before insert on public.community_comments
for each row execute function public.flag_offensive_community_comment();

alter table public.community_comments enable row level security;

drop policy if exists "Anyone can read published community comments" on public.community_comments;
drop policy if exists "Public can read published community comments" on public.community_comments;
create policy "Public can read published community comments"
on public.community_comments for select to anon, authenticated
using (
  status='published'
  or exists (
    select 1 from public.user_roles r
    where r.user_id=auth.uid() and r.role='admin'
  )
);

drop policy if exists "Authenticated users can create own comments" on public.community_comments;
drop policy if exists "Players and admins can create own comments" on public.community_comments;
create policy "Players and admins can create own comments"
on public.community_comments for insert to authenticated
with check (
  user_id=auth.uid()
  and exists (
    select 1 from public.user_roles r
    where r.user_id=auth.uid() and r.role in ('player','admin')
  )
);

drop policy if exists "Only administrators review community comments" on public.community_comments;
create policy "Only administrators review community comments"
on public.community_comments for update to authenticated
using (
  exists (select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='admin')
)
with check (
  exists (select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='admin')
);

drop policy if exists "Only administrators delete community comments" on public.community_comments;
create policy "Only administrators delete community comments"
on public.community_comments for delete to authenticated
using (
  exists (select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='admin')
);

grant select on public.community_comments to anon, authenticated;
grant insert, update, delete on public.community_comments to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.community_comments;
exception
  when duplicate_object then null;
  when undefined_object then
    raise notice 'No existe supabase_realtime. Activa community_comments en Database > Publications.';
end $$;



-- ==================== 06 · seguimiento y realtime de torneos ====================
-- VALORANT COMMUNITY: seguimiento de torneos, resultados y actualizaciones en vivo.
-- Ejecutar una sola vez en Supabase > SQL Editor. No elimina datos.

-- Los resultados son visibles para todos; solo administradores/organizadores/moderadores los modifican.
grant select on table public.tournaments, public.tournament_registrations, public.matches to anon, authenticated;
grant insert, update, delete on table public.matches to authenticated;

alter table public.matches enable row level security;

drop policy if exists "matches are viewable" on public.matches;
create policy "matches are viewable"
on public.matches for select
using (true);

drop policy if exists "admins manage matches" on public.matches;
create policy "admins manage matches"
on public.matches for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Índices para cargar rápidamente el cuadro por torneo y ronda.
create index if not exists matches_tournament_round_idx
  on public.matches (tournament_id, round_number, created_at);
create index if not exists registrations_tournament_idx
  on public.tournament_registrations (tournament_id, status);

-- Activar Realtime para cambios en torneos, inscripciones y resultados.
-- La comprobación evita errores si alguna tabla ya está publicada.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matches') then
    alter publication supabase_realtime add table public.matches;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tournaments') then
    alter publication supabase_realtime add table public.tournaments;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='tournament_registrations') then
    alter publication supabase_realtime add table public.tournament_registrations;
  end if;
end $$;



-- ==================== 07 · clasificación y referencias de participantes ====================
-- VALORANT COMMUNITY: clasificación competitiva automática.
-- Ejecutar una sola vez en Supabase > SQL Editor. No borra ni modifica resultados.
-- Las estadísticas se calculan desde matches ya guardados. Solo cuentan partidos Finalizados.

-- Guardar referencias UUID junto a los nombres de los participantes.
-- Esto mantiene el historial correcto aunque un jugador cambie su nombre público.
alter table public.matches add column if not exists participant_a_player_id uuid references public.profiles(id) on delete set null;
alter table public.matches add column if not exists participant_a_team_id uuid references public.teams(id) on delete set null;
alter table public.matches add column if not exists participant_b_player_id uuid references public.profiles(id) on delete set null;
alter table public.matches add column if not exists participant_b_team_id uuid references public.teams(id) on delete set null;

-- Completar referencias de partidos históricos usando los nombres actuales cuando exista una coincidencia única.
update public.matches m set participant_a_player_id = p.id
from public.profiles p
where m.participant_a_player_id is null and lower(trim(m.participant_a))=lower(trim(p.display_name))
  and not exists (select 1 from public.teams t where lower(trim(t.name))=lower(trim(m.participant_a)));
update public.matches m set participant_b_player_id = p.id
from public.profiles p
where m.participant_b_player_id is null and lower(trim(m.participant_b))=lower(trim(p.display_name))
  and not exists (select 1 from public.teams t where lower(trim(t.name))=lower(trim(m.participant_b)));
update public.matches m set participant_a_team_id = t.id
from public.teams t
where m.participant_a_team_id is null and lower(trim(m.participant_a))=lower(trim(t.name));
update public.matches m set participant_b_team_id = t.id
from public.teams t
where m.participant_b_team_id is null and lower(trim(m.participant_b))=lower(trim(t.name));

create index if not exists matches_ranked_status_idx
  on public.matches (status, tournament_id, round_number);
create index if not exists profiles_display_name_lower_idx
  on public.profiles (lower(display_name));
create index if not exists teams_name_lower_idx
  on public.teams (lower(name));

-- Vista por jugador: un resultado de equipo se atribuye a cada integrante inscrito
-- en team_members; los enfrentamientos 1 vs 1 se atribuyen al perfil por display_name.
create or replace view public.ranked_player_standings
with (security_invoker = true)
as
with finished_sides as (
  select m.id as match_id, m.tournament_id, m.round_number, m.created_at as played_at,
         m.participant_a as participant_name, m.participant_a_player_id as player_id,
         m.participant_a_team_id as team_id,
         case when m.winner = m.participant_a then 'W' else 'L' end as result
  from public.matches m
  where m.status = 'Finalizado' and m.winner is not null
    and m.participant_a <> 'DESCANSA' and m.participant_b <> 'DESCANSA'
  union all
  select m.id, m.tournament_id, m.round_number, m.created_at,
         m.participant_b, m.participant_b_player_id, m.participant_b_team_id,
         case when m.winner = m.participant_b then 'W' else 'L' end
  from public.matches m
  where m.status = 'Finalizado' and m.winner is not null
    and m.participant_a <> 'DESCANSA' and m.participant_b <> 'DESCANSA'
), resolved_players as (
  -- Referencias UUID guardadas al crear el cuadro: son la fuente preferida.
  select fs.match_id, fs.tournament_id, fs.played_at, fs.player_id as user_id, fs.result
  from finished_sides fs where fs.player_id is not null
  union all
  select fs.match_id, fs.tournament_id, fs.played_at, tm.user_id, fs.result
  from finished_sides fs join public.team_members tm on tm.team_id=fs.team_id
  where fs.team_id is not null
  union all
  -- Compatibilidad con partidos antiguos que todavía no tenían UUID asociado.
  select fs.match_id, fs.tournament_id, fs.played_at, p.id, fs.result
  from finished_sides fs join public.profiles p on lower(trim(p.display_name))=lower(trim(fs.participant_name))
  where fs.player_id is null and fs.team_id is null
    and not exists (select 1 from public.teams t where lower(trim(t.name))=lower(trim(fs.participant_name))
                    and fs.participant_name is not null)
  union all
  select fs.match_id, fs.tournament_id, fs.played_at, tm.user_id, fs.result
  from finished_sides fs join public.teams t on lower(trim(t.name))=lower(trim(fs.participant_name))
  join public.team_members tm on tm.team_id=t.id
  where fs.player_id is null and fs.team_id is null
), per_match as (
  -- Evitar contar dos veces a una persona en un mismo partido por coincidencias de nombre.
  select distinct on (user_id, match_id)
         user_id, match_id, tournament_id, played_at, result
  from resolved_players
  order by user_id, match_id, played_at desc
), ordered_results as (
  select pm.*,
         row_number() over (partition by user_id order by played_at desc, match_id desc) as rn,
         first_value(result) over (partition by user_id order by played_at desc, match_id desc) as latest_result
  from per_match pm
), streaks as (
  select user_id,
         count(*) filter (where rn < coalesce((
           select min(o2.rn) from ordered_results o2
           where o2.user_id = o.user_id and o2.rn > 1 and o2.result <> o.latest_result
         ), 2147483647))::integer as streak_length,
         max(latest_result) as latest_result
  from ordered_results o
  group by user_id
), stats as (
  select user_id,
         count(*)::integer as matches_played,
         count(*) filter (where result = 'W')::integer as wins,
         count(*) filter (where result = 'L')::integer as losses,
         count(distinct tournament_id)::integer as tournaments_played
  from per_match
  group by user_id
), tournament_last_round as (
  select tournament_id, max(round_number) as last_round
  from public.matches
  group by tournament_id
), champions_raw as (
  select m.tournament_id, m.winner as participant_name,
         case when m.winner=m.participant_a then m.participant_a_player_id else m.participant_b_player_id end as player_id,
         case when m.winner=m.participant_a then m.participant_a_team_id else m.participant_b_team_id end as team_id
  from public.matches m
  join tournament_last_round lr on lr.tournament_id=m.tournament_id and lr.last_round=m.round_number
  where m.status='Finalizado' and m.winner is not null
    and (select count(*) from public.matches mx where mx.tournament_id=m.tournament_id and mx.round_number=lr.last_round)=1
), champions as (
  select c.tournament_id, c.player_id as user_id from champions_raw c where c.player_id is not null
  union all
  select c.tournament_id, tm.user_id from champions_raw c join public.team_members tm on tm.team_id=c.team_id where c.team_id is not null
  union all
  select c.tournament_id, p.id from champions_raw c join public.profiles p on lower(trim(p.display_name))=lower(trim(c.participant_name))
  where c.player_id is null and c.team_id is null
  union all
  select c.tournament_id, tm.user_id from champions_raw c join public.teams t on lower(trim(t.name))=lower(trim(c.participant_name))
  join public.team_members tm on tm.team_id=t.id where c.player_id is null and c.team_id is null
), titles as (
  select user_id, count(distinct tournament_id)::integer as tournaments_won
  from champions group by user_id
)
select p.id as user_id,
       coalesce(s.matches_played,0)::integer as matches_played,
       coalesce(s.wins,0)::integer as wins,
       coalesce(s.losses,0)::integer as losses,
       (coalesce(s.wins,0)*3)::integer as points,
       case when coalesce(s.matches_played,0)=0 then 0
            else round((s.wins::numeric / s.matches_played::numeric)*100,1) end as win_rate,
       coalesce(s.tournaments_played,0)::integer as tournaments_played,
       coalesce(t.tournaments_won,0)::integer as tournaments_won,
       case when st.latest_result='W' then coalesce(st.streak_length,0)
            when st.latest_result='L' then -coalesce(st.streak_length,0) else 0 end::integer as current_streak,
       st.latest_result as last_result
from public.profiles p
left join stats s on s.user_id=p.id
left join titles t on t.user_id=p.id
left join streaks st on st.user_id=p.id;

grant select on public.ranked_player_standings to anon, authenticated;

-- Asegurar que los cambios de resultados sigan emitiendo eventos para actualizar la tabla en vivo.
do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='matches') then
    alter publication supabase_realtime add table public.matches;
  end if;
end $$;



-- ==================== 08 · permisos de inscripción ====================
-- VALORANT COMMUNITY: corregir permisos de inscripción a torneos.
-- Ejecutar en Supabase > SQL Editor. No elimina inscripciones ni datos.

grant usage on schema public to authenticated;
grant select, insert on table public.tournament_registrations to authenticated;

alter table public.tournament_registrations enable row level security;

-- Permitir que un jugador se inscriba a sí mismo,
-- que el capitán inscriba un equipo propio y que administración inscriba.
drop policy if exists "participants create registrations" on public.tournament_registrations;
create policy "participants create registrations"
on public.tournament_registrations
for insert
to authenticated
with check (
  public.is_admin()
  or player_id = auth.uid()
  or (
    team_id is not null
    and exists (
      select 1
      from public.teams t
      where t.id = team_id
        and t.captain_id = auth.uid()
    )
  )
);

-- Lectura pública de la lista de inscritos, como ya utiliza la aplicación.
grant select on table public.tournament_registrations to anon;



-- ==================== 09 · validaciones de inscripción ====================
-- Valida modalidad, tipo de participante, roster, capitán y cupos desde PostgreSQL.
-- El bloqueo del torneo evita que dos inscripciones simultáneas excedan la capacidad.

create or replace function public.validate_tournament_registration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text;
  v_capacity integer;
  v_status text;
  v_required integer;
  v_team_mode text;
  v_team_captain uuid;
  v_member_count integer;
  v_active_count integer;
begin
  select mode, capacity, status
    into v_mode, v_capacity, v_status
  from public.tournaments
  where id = new.tournament_id
  for update;

  if not found then
    raise exception 'El torneo ya no existe.' using errcode = '23503';
  end if;
  if v_status <> 'Abierto' then
    raise exception 'Las inscripciones de este torneo están cerradas.' using errcode = '23514';
  end if;

  v_required := split_part(v_mode, ' ', 1)::integer;

  if v_required = 1 then
    if new.player_id is null or new.team_id is not null then
      raise exception 'La modalidad 1 vs 1 requiere la inscripción de un jugador individual.' using errcode = '23514';
    end if;
  else
    if new.team_id is null or new.player_id is not null then
      raise exception 'Esta modalidad requiere inscribir un equipo.' using errcode = '23514';
    end if;

    select mode, captain_id
      into v_team_mode, v_team_captain
    from public.teams
    where id = new.team_id;

    if not found or v_team_mode <> v_mode then
      raise exception 'El equipo no pertenece a la modalidad de este torneo.' using errcode = '23514';
    end if;

    select count(*)::integer
      into v_member_count
    from public.team_members
    where team_id = new.team_id;

    if v_member_count <> v_required then
      raise exception 'El equipo debe tener exactamente % integrantes.', v_required using errcode = '23514';
    end if;

    if auth.uid() is not null
       and not public.is_admin()
       and v_team_captain <> auth.uid() then
      raise exception 'Solo el capitán puede inscribir este equipo.' using errcode = '42501';
    end if;
  end if;

  select count(*)::integer
    into v_active_count
  from public.tournament_registrations r
  where r.tournament_id = new.tournament_id
    and r.status not in ('Retirada', 'Rechazada');

  if v_active_count >= v_capacity
     and new.status not in ('Retirada', 'Rechazada') then
    raise exception 'El torneo alcanzó su capacidad máxima.' using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_tournament_registration_trigger
  on public.tournament_registrations;
create trigger validate_tournament_registration_trigger
before insert on public.tournament_registrations
for each row execute function public.validate_tournament_registration();

