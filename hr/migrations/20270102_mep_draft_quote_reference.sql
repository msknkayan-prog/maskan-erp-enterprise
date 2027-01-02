-- Reserve the existing quotation identity sequence when a pricing draft is first saved.
-- The number is assigned by the database, not by the browser. Existing numbers are immutable.
create or replace function mep_private.assign_draft_quote_reference()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare
 previous jsonb := '{}'::jsonb;
 p jsonb; s jsonb; old_p jsonb; old_s jsonb;
 new_projects jsonb := '[]'::jsonb; new_scenarios jsonb; clean jsonb;
 number_text text; year_text text;
begin
 if tg_op='UPDATE' then previous:=old.payload; end if;
 for p in select value from jsonb_array_elements(coalesce(new.payload->'projects','[]'::jsonb)) loop
  select value into old_p from jsonb_array_elements(coalesce(previous->'projects','[]'::jsonb)) where value->>'id'=p->>'id' limit 1;
  new_scenarios:='[]'::jsonb;
  for s in select value from jsonb_array_elements(coalesce(p->'scenarios','[]'::jsonb)) loop
   select value into old_s from jsonb_array_elements(coalesce(old_p->'scenarios','[]'::jsonb)) where value->>'id'=s->>'id' limit 1;
   clean:=s-'draftQuoteNumber'-'draftQuoteYear'-'requestQuoteNumber';
   number_text:=old_s->>'draftQuoteNumber'; year_text:=old_s->>'draftQuoteYear';
   if coalesce(number_text,'') !~ '^[1-9][0-9]{0,16}$' or coalesce(year_text,'') !~ '^[0-9]{4}$' then
    number_text:=null; year_text:=null;
    if s->>'requestQuoteNumber'='true' then
     -- If an old draft already produced a quotation, never change that original reference.
     select q.quote_number::text,extract(year from q.issued_on)::integer::text
       into number_text,year_text
       from public.maskan_mep_quotes q
       where q.owner_id=new.owner_id and q.company=new.company and q.scenario_id=s->>'id'
         and q.snapshot->'project'->>'id'=p->>'id'
       order by q.quote_number limit 1;
     if number_text is null then
      number_text:=nextval('public.maskan_mep_quotes_quote_number_seq'::regclass)::text;
      year_text:=extract(year from timezone('Asia/Riyadh',now()))::integer::text;
     end if;
    end if;
   end if;
   if number_text is not null and year_text is not null then
    clean:=clean||jsonb_build_object('draftQuoteNumber',number_text,'draftQuoteYear',year_text);
   end if;
   new_scenarios:=new_scenarios||jsonb_build_array(clean);
  end loop;
  new_projects:=new_projects||jsonb_build_array(jsonb_set(p,'{scenarios}',new_scenarios));
 end loop;
 new.payload:=jsonb_set(new.payload,'{projects}',new_projects);
 return new;
end $$;
revoke all on function mep_private.assign_draft_quote_reference() from public;
grant execute on function mep_private.assign_draft_quote_reference() to authenticated;
drop trigger if exists zz_assign_mep_draft_quote_reference on public.maskan_mep_drafts;
create trigger zz_assign_mep_draft_quote_reference before insert or update of payload on public.maskan_mep_drafts
 for each row execute function mep_private.assign_draft_quote_reference();

-- First issuance uses the reserved number of the same owner/company/project/scenario.
-- Subsequent issues keep the normal identity-generated number: issued records stay immutable.
create or replace function mep_private.use_reserved_quote_reference()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare reserved text; reserved_year text;
begin
 select s.value->>'draftQuoteNumber',s.value->>'draftQuoteYear' into reserved,reserved_year
 from public.maskan_mep_drafts d
 cross join lateral jsonb_array_elements(coalesce(d.payload->'projects','[]'::jsonb)) p(value)
 cross join lateral jsonb_array_elements(coalesce(p.value->'scenarios','[]'::jsonb)) s(value)
 where d.owner_id=new.owner_id and d.company=new.company
   and p.value->>'id'=new.snapshot->'project'->>'id' and s.value->>'id'=new.scenario_id
   and s.value->>'id'=new.snapshot->'scenario'->>'id'
 limit 1;
 if coalesce(reserved,'') ~ '^[1-9][0-9]{0,16}$'
   and coalesce(reserved_year,'') ~ '^[0-9]{4}$'
   and new.snapshot->'scenario'->>'draftQuoteNumber'=reserved
   and new.snapshot->'scenario'->>'draftQuoteYear'=reserved_year
   and not exists(select 1 from public.maskan_mep_quotes q where q.quote_number=reserved::bigint)
 then
  new.quote_number:=reserved::bigint;
 end if;
 return new;
end $$;
revoke all on function mep_private.use_reserved_quote_reference() from public;
grant execute on function mep_private.use_reserved_quote_reference() to authenticated;
drop trigger if exists use_reserved_mep_quote_reference on public.maskan_mep_quotes;
create trigger use_reserved_mep_quote_reference before insert on public.maskan_mep_quotes
 for each row execute function mep_private.use_reserved_quote_reference();
