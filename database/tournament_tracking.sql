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
