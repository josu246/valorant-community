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
