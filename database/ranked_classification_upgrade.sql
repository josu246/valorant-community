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
