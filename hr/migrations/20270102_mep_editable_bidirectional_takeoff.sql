CREATE OR REPLACE FUNCTION mep_private.protect_mep_takeoff_structure()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare op jsonb; os jsonb; ns jsonb; new_by_code jsonb; old_mode text; service_key text;
begin
 if new.payload is not distinct from old.payload then return new; end if;
 for op in select value from jsonb_array_elements(coalesce(old.payload->'projects','[]'::jsonb)) loop
  for os in select value from jsonb_array_elements(coalesce(op->'scenarios','[]'::jsonb)) loop
   select scenario.value into ns
    from jsonb_array_elements(coalesce(new.payload->'projects','[]'::jsonb)) project(value)
    cross join lateral jsonb_array_elements(coalesce(project.value->'scenarios','[]'::jsonb)) scenario(value)
    where project.value->>'id'=op->>'id' and scenario.value->>'id'=os->>'id' limit 1;
   if ns is null then continue; end if;
   old_mode:=coalesce(os->>'takeoffMode','template');
   if coalesce(ns->>'takeoffMode','template') is distinct from old_mode then
    -- Explicit conversion in either direction preserves the study and all existing lines.
    -- Existing RLS and draft-key checks still govern edit, create and delete permissions.
    if (old_mode='template' and ns->>'takeoffMode'='manual' and ns->>'manualTakeoffConverted'='true')
       or (old_mode='manual' and ns->>'takeoffMode'='template' and ns->>'manualTakeoffConverted' is null) then
     if current_user not in ('postgres','service_role','supabase_admin')
       and not coalesce(mep_private.can_pricing_action('edit',new.company),false) then
      raise exception 'No permission to edit takeoff mode' using errcode='42501';
     end if;
     if exists (
      select value->>'code' from jsonb_array_elements(coalesce(os->'items','[]'::jsonb))
      except
      select value->>'code' from jsonb_array_elements(coalesce(ns->'items','[]'::jsonb))
     ) then
      raise exception 'Manual takeoff conversion must retain existing lines' using errcode='23514';
     end if;
     continue;
    end if;
    raise exception 'Create a separate scenario to change takeoff mode' using errcode='23514';
   end if;
   if old_mode<>'template' then continue; end if;
   service_key:=coalesce(os->>'serviceKey','');
   select coalesce(jsonb_object_agg(value->>'code',value),'{}'::jsonb) into new_by_code
    from jsonb_array_elements(coalesce(ns->'items','[]'::jsonb)) where value->>'code' is not null;
   if exists(
    select 1 from jsonb_array_elements(coalesce(os->'items','[]'::jsonb)) old_row(r)
    cross join lateral (select new_by_code->(r->>'code') as nr) x
    where (r->>'templateFixed'='true' or
           ((r->>'addedFromBasket') is distinct from 'true' and left(r->>'code',7)<>'CUSTOM-' and left(r->>'code',4)<>'SRC-') or
           ((service_key like '%-structure-material' or service_key like '%-structure-labor' or service_key in ('hvac-split','hvac-package')) and left(r->>'code',length('CUSTOM-'||service_key||'-'))='CUSTOM-'||service_key||'-'))
     and (nr is null or nr->>'trade' is distinct from r->>'trade'
       or nr->>'stage' is distinct from r->>'stage'
       or (r->>'templateFixed'='true' and nr->>'templateFixed' is distinct from 'true'))
   ) then raise exception 'Fixed template lines cannot be removed or recategorized; switch to manual takeoff' using errcode='23514'; end if;
  end loop;
 end loop;
 return new;
end;
$function$;
