create table public.maskan_hvac_contract_templates (
  template_key text primary key check (template_key='hvac-ar-v1'),
  company text not null check(company='المعايير العصرية'),
  payload text not null check(char_length(payload) between 1000 and 1000000),
  created_at timestamptz not null default now()
);
alter table public.maskan_hvac_contract_templates enable row level security;
revoke all on public.maskan_hvac_contract_templates from public, anon, authenticated;
grant select on public.maskan_hvac_contract_templates to authenticated;
create policy hvac_contract_template_read on public.maskan_hvac_contract_templates for select to authenticated using ((select mep_private.can_quote_for(company)));
