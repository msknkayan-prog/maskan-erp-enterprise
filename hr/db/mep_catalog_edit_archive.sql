create or replace function mep_private.can_manage_catalog() returns boolean
language sql stable security definer set search_path to '' as $$
select (select auth.uid()) is not null and exists (
 select 1 from hr.members m
 where lower(trim(m.email))=lower(trim(coalesce((select auth.jwt())->>'email','')))
 and coalesce(m.is_active,true) and m.role='admin'
);
$$;
revoke all on function mep_private.can_manage_catalog() from public, anon;
grant execute on function mep_private.can_manage_catalog() to authenticated;
create table public.maskan_mep_catalog_overrides (
 code text primary key check (char_length(code) between 1 and 160),
 revision integer not null default 1 check (revision > 0),
 edited boolean not null default false,
 deleted boolean not null default false,
 name text check (name is null or char_length(trim(name)) between 1 and 500),
 unit text check (unit is null or char_length(trim(unit)) between 1 and 100),
 basis text check (basis is null or char_length(basis) <= 2000),
 material numeric check (material is null or material between 0 and 100000000),
 labor numeric check (labor is null or labor between 0 and 100000000),
 updated_by uuid not null default auth.uid(),
 updated_at timestamptz not null default now(),
 check (not edited or (name is not null and unit is not null and basis is not null and (code not like 'SRC-%' or material is not null)))
);
alter table public.maskan_mep_catalog_overrides enable row level security;
revoke all on public.maskan_mep_catalog_overrides from anon, authenticated;
grant select,insert,update on public.maskan_mep_catalog_overrides to authenticated;
create policy mep_catalog_overrides_read on public.maskan_mep_catalog_overrides for select to authenticated using ((select mep_private.can_estimate()));
create policy mep_catalog_overrides_insert on public.maskan_mep_catalog_overrides for insert to authenticated with check ((select mep_private.can_manage_catalog()) and updated_by=(select auth.uid()));
create policy mep_catalog_overrides_update on public.maskan_mep_catalog_overrides for update to authenticated using ((select mep_private.can_manage_catalog())) with check ((select mep_private.can_manage_catalog()) and updated_by=(select auth.uid()));
create function mep_private.stamp_catalog_override() returns trigger language plpgsql security invoker set search_path to '' as $$
begin new.updated_by := auth.uid(); new.updated_at := now(); return new; end;
$$;
revoke all on function mep_private.stamp_catalog_override() from public,anon,authenticated;
create trigger stamp_catalog_override before insert or update on public.maskan_mep_catalog_overrides for each row execute function mep_private.stamp_catalog_override();