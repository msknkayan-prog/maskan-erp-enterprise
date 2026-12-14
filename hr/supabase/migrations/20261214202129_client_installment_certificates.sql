-- Dated installments and milestones share a single, manager-gated certificate path.
alter table hr.client_documents add column ai_draft jsonb, add column content_hash text;
update hr.client_documents d set content_hash=encode(sha256(b.bytes),'hex')
from hr.blobs b where d.blob_key=b.key and d.document_type in ('contract','contract_appendix');
alter table hr.client_installments
 alter column due_date drop not null,
 add column source_document_id uuid references hr.client_documents(id),
 add column source_excerpt text,
 add column percentage_basis numeric(18,2),
 add column pm_approved_by text,
 add column pm_approved_name text,
 add column pm_approved_at timestamptz,
 add constraint client_installment_trigger_required check (due_date is not null or length(btrim(description))>0),
 add constraint client_installment_approval_complete check (
   (pm_approved_at is null and pm_approved_by is null and pm_approved_name is null) or
   (pm_approved_at is not null and pm_approved_by is not null and pm_approved_name is not null)
 );
alter table hr.client_claims add column certificate_data jsonb;
create unique index client_claims_certificate_once on hr.client_claims(certificate_no) where certificate_no is not null;
create index client_documents_contract_hash on hr.client_documents(contract_id,content_hash) where content_hash is not null;

-- Called in the approval transaction. Periodic reconciliation cannot certify by date alone.
create or replace function hr.auto_generate_client_claims()
returns integer language plpgsql security invoker set search_path to 'hr','pg_catalog'
as $function$
declare inserted integer;
begin
 insert into hr.client_claims(contract_id,installment_id,claim_no,certificate_no,raised_at,amount_ex_vat,vat_amount,created_by,certificate_data)
 select c.id,i.id,'CLM-'||ref.code,'IPC-'||ref.code,ref.approved_on,
 i.amount_ex_vat,round(i.amount_ex_vat*c.vat_rate,2),i.pm_approved_by,
 jsonb_build_object(
  'contract_no',c.contract_no,'company',c.company,'customer',c.customer,'project_name',c.project_name,
  'project_manager',c.project_manager,'manager_name',i.pm_approved_name,'approved_on',ref.approved_on,
  'installment_no',i.installment_no,'title',i.title,'condition',i.description,'due_date',i.due_date,
  'payment_percent',i.payment_percent,'vat_rate',c.vat_rate,'contract_value',basis.total,
  'percentage_basis',coalesce(i.percentage_basis,basis.total),
  'previous_amount',prior.amount,'previous_vat',prior.vat,'previous_percent',prior.percent,
  'item_count',(select count(*) from hr.client_installment_items t where t.installment_id=i.id)
 )
 from hr.client_installments i join hr.client_contracts c on c.id=i.contract_id
 cross join lateral (select (i.pm_approved_at at time zone 'Asia/Riyadh')::date as approved_on,
   to_char(i.pm_approved_at at time zone 'Asia/Riyadh','YYYYMMDD')||'-'||upper(left(c.id::text,8))||'-P'||lpad(i.sequence_no::text,2,'0') as code) ref
 cross join lateral (select c.base_ex_vat+coalesce(sum(case when a.kind='extra' then a.amount_ex_vat else -a.amount_ex_vat end),0) as total
  from hr.client_adjustments a where a.contract_id=c.id and a.approved_at is not null) basis
 cross join lateral (select coalesce(sum(cl.amount_ex_vat),0) as amount,coalesce(sum(cl.vat_amount),0) as vat,
  coalesce(sum(coalesce(pi.payment_percent,cl.amount_ex_vat*100/nullif(basis.total,0))),0) as percent
  from hr.client_claims cl join hr.client_installments pi on pi.id=cl.installment_id
  where cl.contract_id=c.id and cl.installment_id<>i.id and cl.status<>'cancelled'
    and (cl.certificate_no is not null or cl.status='issued')) prior
 where i.status='scheduled' and c.contract_status in ('active','completed') and i.sequence_no between 1 and 10
 and i.pm_approved_at is not null and i.amount_ex_vat>0
 and (i.due_date is null or i.due_date<=ref.approved_on)
 and not exists(select 1 from hr.client_claims cl where cl.installment_id=i.id)
 on conflict(installment_id) do nothing;
 get diagnostics inserted=row_count;
 return inserted;
end $function$;
