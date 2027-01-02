-- Independent permissions; retain prior role defaults unless an administrator explicitly overrides them.
create or replace function mep_private.can_pricing_action(requested text,target_company text default null) returns boolean
language sql stable security definer set search_path to '' as $$
 select requested in ('view','create','edit','delete','approve','print','export')
 and (select auth.uid()) is not null and exists (
 select 1 from hr.members m
 cross join lateral (select coalesce(nullif(m.permissions,''),'{}')::jsonb as p) x
 where lower(trim(m.email))=lower(trim(coalesce((select auth.jwt())->>'email','')))
 and coalesce(m.is_active,true)
 and (m.role='admin' or (
   (case when jsonb_typeof(x.p->'technical_estimation:view')='boolean' then (x.p->>'technical_estimation:view')::boolean
    else m.role in ('projects_director','project_manager','finance') and x.p->>'projects:view' is distinct from 'false' end)
   and (requested='view' or case when jsonb_typeof(x.p->('technical_estimation:'||requested))='boolean'
       then (x.p->>('technical_estimation:'||requested))::boolean
       else m.role in ('projects_director','project_manager','finance') and x.p->>'projects:view' is distinct from 'false' end)))
 and (target_company is null or target_company='الكل' or m.role='admin' or m.companies='*' or
   (case when left(coalesce(m.companies,''),1)='[' then m.companies::jsonb ? target_company else false end))
 );
$$;
revoke all on function mep_private.can_pricing_action(text,text) from public,anon;
grant execute on function mep_private.can_pricing_action(text,text) to authenticated;
create or replace function mep_private.can_estimate() returns boolean
language sql stable security definer set search_path to '' as $$
 select mep_private.can_pricing_action('view',null);
$$;
create or replace function mep_private.can_quote_for(target_company text) returns boolean
language sql stable security definer set search_path to '' as $$
 select target_company <> 'الكل' and target_company <> '' and mep_private.can_pricing_action('view',target_company);
$$;
alter policy mep_draft_read on public.maskan_mep_drafts using (owner_id=(select auth.uid()) and mep_private.can_pricing_action('view',company));
alter policy mep_draft_insert on public.maskan_mep_drafts with check (owner_id=(select auth.uid()) and mep_private.can_pricing_action('create',company));
alter policy mep_draft_update on public.maskan_mep_drafts using (owner_id=(select auth.uid()) and mep_private.can_pricing_action('edit',company)) with check (owner_id=(select auth.uid()) and mep_private.can_pricing_action('edit',company));
alter policy mep_quotes_create on public.maskan_mep_quotes with check (owner_id=(select auth.uid()) and company <> 'الكل' and company <> '' and mep_private.can_pricing_action('approve',company));
-- Stable identity set for enforcing creation and deletion inside the JSON workspace.
create or replace function mep_private.draft_keys(doc jsonb) returns setof jsonb
language sql immutable security invoker set search_path to '' as $$
 with projects as (select value p from jsonb_array_elements(coalesce(doc->'projects','[]'::jsonb))),
 scenarios as (select p->>'id' pid,sc.value s from projects cross join lateral jsonb_array_elements(coalesce(p->'scenarios','[]'::jsonb)) sc)
 select jsonb_build_array('project',p->>'id') from projects
 union all select jsonb_build_array('scenario',pid,s->>'id') from scenarios
 union all select jsonb_build_array('item',pid,s->>'id',r.value->>'code') from scenarios cross join lateral jsonb_array_elements(coalesce(s->'items','[]'::jsonb)) r
 union all select jsonb_build_array('quote_item',pid,s->>'id',r.value->>'code') from scenarios cross join lateral jsonb_array_elements(coalesce(s->'quoteItems','[]'::jsonb)) r;
$$;
revoke all on function mep_private.draft_keys(jsonb) from public,anon;
grant execute on function mep_private.draft_keys(jsonb) to authenticated;
create or replace function mep_private.can_link_project(project_id text,target_company text) returns boolean language sql stable security definer set search_path to '' as $$
 select (select auth.uid()) is not null and exists (
 select 1 from hr.members m join hr.records r on r.id=project_id and r.module='projects'
 where lower(trim(m.email))=lower(trim(coalesce((select auth.jwt())->>'email','')))
 and coalesce(m.is_active,true)
 and (m.role='admin' or m.projects='*' or (case when left(coalesce(m.projects,''),1)='[' then m.projects::jsonb ? project_id else false end))
 and (target_company='الكل' or target_company=r.company)
 and mep_private.can_pricing_action('view',r.company)
 );
$$;
revoke all on function mep_private.can_link_project(text,text) from public,anon;
grant execute on function mep_private.can_link_project(text,text) to authenticated;
create or replace function mep_private.enforce_draft_permissions() returns trigger
language plpgsql security invoker set search_path to '' as $$
declare previous jsonb := '{}'::jsonb; p jsonb; old_link text; new_link text;
begin
 if current_user in ('postgres','service_role','supabase_admin') then return new; end if;
 if tg_op='UPDATE' then
  if new.owner_id is distinct from old.owner_id or new.company is distinct from old.company then raise exception 'Cannot reassign a draft' using errcode='42501'; end if;
  previous:=old.payload;
  if not mep_private.can_pricing_action('create',new.company) and exists (select * from mep_private.draft_keys(new.payload) except select * from mep_private.draft_keys(previous)) then raise exception 'No permission to add study or items' using errcode='42501'; end if;
  if not mep_private.can_pricing_action('delete',new.company) and exists (select * from mep_private.draft_keys(previous) except select * from mep_private.draft_keys(new.payload)) then raise exception 'No permission to delete study or items' using errcode='42501'; end if;
 end if;
 for p in select value from jsonb_array_elements(coalesce(new.payload->'projects','[]'::jsonb)) loop
  new_link:=coalesce(p->>'projectId','');
  select value->>'projectId' into old_link from jsonb_array_elements(coalesce(previous->'projects','[]'::jsonb)) where value->>'id'=p->>'id' limit 1;
  if new_link<>'' and new_link is distinct from coalesce(old_link,'') and not mep_private.can_link_project(new_link,new.company) then raise exception 'Project outside assigned scope' using errcode='42501'; end if;
 end loop;
 return new;
end;
$$;
revoke all on function mep_private.enforce_draft_permissions() from public,anon,authenticated;
create trigger enforce_mep_draft_permissions before insert or update on public.maskan_mep_drafts for each row execute function mep_private.enforce_draft_permissions();
-- Offer preparation for the specified employee and all current active project managers/directors.
update hr.members m
set permissions=(coalesce(nullif(m.permissions,''),'{}')::jsonb ||
 '{"technical_estimation:view":true,"technical_estimation:create":true,"technical_estimation:edit":true,"technical_estimation:print":true,"technical_estimation:export":true}'::jsonb)::text
where coalesce(m.is_active,true) and (
 m.role in ('project_manager','projects_director') or exists(
 select 1 from hr.records r where r.id=m.employee_id and r.module='employees' and r.code='40289' and r.data::jsonb->>'name'='احمد الزارعي'
 )
);