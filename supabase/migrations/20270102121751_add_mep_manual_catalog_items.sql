-- Director-created catalogue items use the existing admin-only overrides table, separate from imported records.
alter table public.maskan_mep_catalog_overrides
  add column if not exists catalog_trade text,
  add column if not exists catalog_stage text;
alter table public.maskan_mep_catalog_overrides
  add constraint maskan_mep_catalog_manual_classification_check
  check (
    (code !~ '^CAT-[A-F0-9]{12}$' and catalog_trade is null and catalog_stage is null)
    or
    (code ~ '^CAT-[A-F0-9]{12}$' and catalog_trade is not null and catalog_stage is not null
     and catalog_trade in ('سباكة','كهرباء','تكييف','عظم','أخرى')
     and catalog_stage in ('تأسيس','تشطيب','توريد','تركيب','عمالة','اختبار','إشراف هندسي'))
  );
