CREATE OR REPLACE FUNCTION mep_private.assign_draft_quote_reference()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 previous jsonb := '{}'::jsonb;
 p jsonb; s jsonb; old_p jsonb; old_s jsonb;
 new_projects jsonb := '[]'::jsonb; new_scenarios jsonb; clean jsonb;
 number_text text; year_text text;
 quote_date_text text;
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
    -- The date is assigned once, in Riyadh time; dated drafts and issued snapshots are not rewritten.
    if coalesce(clean->>'quoteDate','')='' then
     quote_date_text:=nullif(old_s->>'quoteDate','');
     if quote_date_text is null then
      select q.issued_on::date::text into quote_date_text
       from public.maskan_mep_quotes q
       where q.owner_id=new.owner_id and q.company=new.company and q.scenario_id=s->>'id'
         and q.snapshot->'project'->>'id'=p->>'id'
       order by q.quote_number limit 1;
     end if;
     clean:=clean||jsonb_build_object('quoteDate',coalesce(quote_date_text,timezone('Asia/Riyadh',now())::date::text));
    end if;
   end if;
   new_scenarios:=new_scenarios||jsonb_build_array(clean);
  end loop;
  new_projects:=new_projects||jsonb_build_array(jsonb_set(p,'{scenarios}',new_scenarios));
 end loop;
 new.payload:=jsonb_set(new.payload,'{projects}',new_projects);
 return new;
end $function$;
