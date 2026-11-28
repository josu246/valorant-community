-- Permitir también equipos individuales 1 vs 1.
-- No elimina equipos ni integrantes existentes.
alter table public.teams
  drop constraint if exists teams_mode_check;

alter table public.teams
  add constraint teams_mode_check
  check (mode in ('1 vs 1', '2 vs 2', '3 vs 3', '4 vs 4', '5 vs 5'));
