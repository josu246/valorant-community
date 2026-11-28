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
