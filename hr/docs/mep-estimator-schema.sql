create schema if not exists mep_private;
revoke all on schema mep_private from public, anon;
grant usage on schema mep_private to authenticated;
create function mep_private.can_estimate() returns boolean
language sql stable security definer set search_path = ''
as $$
select (select auth.uid()) is not null and exists (
 select 1 from hr.members m
 where lower(trim(m.email))=lower(trim(coalesce((select auth.jwt())->>'email','')))
 and coalesce(m.is_active,true)
 and (m.role='admin' or (m.role in ('projects_director','project_manager','finance')
 and coalesce(nullif(m.permissions,''),'{}')::jsonb->>'projects:view' is distinct from 'false'))
);
$$;
revoke all on function mep_private.can_estimate() from public, anon;
grant execute on function mep_private.can_estimate() to authenticated;
create table public.maskan_mep_catalog (
 id smallint primary key check(id=1),
 payload jsonb not null check(jsonb_typeof(payload)='array'),
 updated_at timestamptz not null default now()
);
alter table public.maskan_mep_catalog enable row level security;
revoke all on public.maskan_mep_catalog from public, anon, authenticated;
grant select on public.maskan_mep_catalog to authenticated;
create policy mep_catalog_read on public.maskan_mep_catalog for select to authenticated using ((select mep_private.can_estimate()));
create table public.maskan_mep_drafts (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 company text not null check(char_length(company) between 1 and 160),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=2000000),
 revision integer not null check(revision>0),
 updated_at timestamptz not null default now(),
 primary key(owner_id,company)
);
alter table public.maskan_mep_drafts enable row level security;
revoke all on public.maskan_mep_drafts from public, anon, authenticated;
grant select, insert, update on public.maskan_mep_drafts to authenticated;
create policy mep_draft_read on public.maskan_mep_drafts for select to authenticated using (owner_id=(select auth.uid()) and (select mep_private.can_estimate()));
create policy mep_draft_insert on public.maskan_mep_drafts for insert to authenticated with check (owner_id=(select auth.uid()) and (select mep_private.can_estimate()));
create policy mep_draft_update on public.maskan_mep_drafts for update to authenticated using (owner_id=(select auth.uid()) and (select mep_private.can_estimate())) with check (owner_id=(select auth.uid()) and (select mep_private.can_estimate()));