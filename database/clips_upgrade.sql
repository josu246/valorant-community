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
