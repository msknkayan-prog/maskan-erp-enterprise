-- New cash is recorded as receipt allocation legs, never as a change to opening balances.
BEGIN;
ALTER TABLE hr.client_receipts ADD COLUMN IF NOT EXISTS installment_id uuid;
ALTER TABLE hr.client_receipts ADD COLUMN IF NOT EXISTS collection_batch_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS client_installment_contract_identity_uq ON hr.client_installments(id,contract_id);
ALTER TABLE hr.client_receipts ADD CONSTRAINT client_receipt_installment_contract_fk FOREIGN KEY (installment_id,contract_id) REFERENCES hr.client_installments(id,contract_id) ON DELETE RESTRICT;
ALTER TABLE hr.client_receipts ADD CONSTRAINT client_receipt_one_allocation_target CHECK (claim_id IS NULL OR installment_id IS NULL);
CREATE INDEX IF NOT EXISTS client_receipt_direct_installment_idx ON hr.client_receipts(installment_id) WHERE installment_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS client_receipt_collection_batch_idx ON hr.client_receipts(contract_id,collection_batch_id) WHERE collection_batch_id IS NOT NULL;

-- A direct installment receipt reduces the subsequent claim; receipts linked to
-- an issued claim reduce that claim's balance but do not reprice its document.
CREATE OR REPLACE FUNCTION hr.client_installment_net_due(p_id uuid)
 RETURNS numeric LANGUAGE sql STABLE SET search_path TO 'hr', 'pg_catalog'
AS $function$
 SELECT CASE
  WHEN coalesce(c.retention_percent,0)>0 THEN NULL
  WHEN EXISTS (SELECT 1 FROM hr.client_receipts r WHERE r.contract_id=c.id AND r.claim_id IS NULL AND r.installment_id IS NULL) THEN NULL
  WHEN coalesce(c.opening_received,0)>0 AND (i.opening_credit_confirmed_at IS NULL OR EXISTS(SELECT 1 FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled' AND (x.opening_credit_confirmed_at IS NULL OR x.opening_credit_inc_vat IS NULL OR x.opening_credit_inc_vat>hr.client_installment_contractual_gross(x.id))) OR (SELECT coalesce(sum(x.opening_credit_inc_vat),0) FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled')<>c.opening_received) THEN NULL
  WHEN coalesce(c.opening_received,0)=0 AND coalesce(i.opening_credit_inc_vat,0)>0 THEN NULL
  ELSE greatest(0,hr.client_installment_contractual_gross(i.id)-coalesce(i.opening_credit_inc_vat,0)-coalesce((SELECT sum(r.amount_inc_vat) FROM hr.client_receipts r WHERE r.contract_id=c.id AND r.installment_id=i.id AND r.claim_id IS NULL),0)) END
 FROM hr.client_installments i JOIN hr.client_contracts c ON c.id=i.contract_id WHERE i.id=p_id
$function$;

-- Serialize and recheck receipt allocations at the database boundary.
CREATE OR REPLACE FUNCTION hr.guard_client_receipt_allocation()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'hr','pg_catalog'
AS $function$
DECLARE cap numeric; target hr.client_installments%ROWTYPE; c hr.client_contracts%ROWTYPE; used numeric;
BEGIN
 IF TG_OP='UPDATE' AND (OLD.installment_id IS NOT NULL OR NEW.installment_id IS NOT NULL) THEN RAISE EXCEPTION 'التحصيل الموزع مثبت؛ يلزم تسوية مالية موثقة'; END IF;
 IF NEW.installment_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO c FROM hr.client_contracts WHERE id=NEW.contract_id FOR UPDATE;
 SELECT * INTO target FROM hr.client_installments WHERE id=NEW.installment_id AND contract_id=NEW.contract_id FOR UPDATE;
 IF NOT FOUND OR target.status<>'scheduled' OR target.pm_approved_at IS NOT NULL OR EXISTS (SELECT 1 FROM hr.client_claims WHERE installment_id=target.id) THEN
  RAISE EXCEPTION 'الدفعة مرتبطة باعتماد أو مطالبة؛ استخدم التحصيل المرتبط بالمطالبة الصادرة';
 END IF;
 IF c.contract_status NOT IN ('active','completed') OR NEW.collection_batch_id IS NULL OR NEW.request_key IS NULL OR NEW.amount_inc_vat<=0 OR btrim(NEW.reference)='' THEN RAISE EXCEPTION 'بيانات التحصيل الموزع غير صالحة'; END IF;
 IF NEW.paid_at>(now() AT TIME ZONE 'Asia/Riyadh')::date OR (coalesce(c.opening_received,0)>0 AND (c.opening_received_date IS NULL OR NEW.paid_at<=c.opening_received_date)) THEN RAISE EXCEPTION 'تاريخ التحصيل غير صالح'; END IF;
 cap:=hr.client_installment_net_due(target.id);
 IF cap IS NULL OR NEW.amount_inc_vat>cap THEN RAISE EXCEPTION 'التحصيل يتجاوز صافي الدفعة أو يحتاج تسوية'; END IF;
 SELECT round((c.base_ex_vat+coalesce((SELECT sum(CASE WHEN a.kind='extra' THEN a.amount_ex_vat ELSE -a.amount_ex_vat END) FROM hr.client_adjustments a WHERE a.contract_id=c.id AND a.approved_at IS NOT NULL),0))*(1+c.vat_rate),2),
 coalesce(c.opening_received,0)+coalesce((SELECT sum(r.amount_inc_vat) FROM hr.client_receipts r WHERE r.contract_id=c.id),0)
 INTO cap,used;
 IF used+NEW.amount_inc_vat>cap THEN RAISE EXCEPTION 'التحصيل يتجاوز قيمة العقد'; END IF;
 RETURN NEW;
END $function$;
CREATE TRIGGER guard_client_receipt_allocation BEFORE INSERT OR UPDATE ON hr.client_receipts FOR EACH ROW EXECUTE FUNCTION hr.guard_client_receipt_allocation();

CREATE OR REPLACE FUNCTION hr.guard_client_installment_net_approval()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'hr','pg_catalog'
AS $function$
 DECLARE net numeric; gross_limit numeric; previous_claims numeric; opening numeric; direct_paid numeric;
 BEGIN
 IF OLD.pm_approved_at IS NULL AND NEW.pm_approved_at IS NOT NULL THEN
 PERFORM 1 FROM hr.client_contracts WHERE id=NEW.contract_id FOR UPDATE;
 net:=hr.client_installment_net_due(NEW.id);
 IF net IS NULL THEN RAISE EXCEPTION 'راجع توزيع الرصيد الافتتاحي أو حجز الضمان أو التحصيلات غير المرتبطة قبل اعتماد الاستحقاق'; END IF;
 IF net<=0 THEN RAISE EXCEPTION 'الدفعة مغطاة بالتحصيل السابق؛ لا يوجد مبلغ جديد للمطالبة'; END IF;
 SELECT coalesce(c.opening_received,0),round((c.base_ex_vat+coalesce((SELECT sum(CASE WHEN a.kind='extra' THEN a.amount_ex_vat ELSE -a.amount_ex_vat END) FROM hr.client_adjustments a WHERE a.contract_id=c.id AND a.approved_at IS NOT NULL),0))*(1+c.vat_rate),2) INTO opening,gross_limit FROM hr.client_contracts c WHERE c.id=NEW.contract_id;
 SELECT coalesce(sum(cl.amount_inc_vat),0) INTO previous_claims FROM hr.client_claims cl WHERE cl.contract_id=NEW.contract_id AND cl.status<>'cancelled';
 SELECT coalesce(sum(r.amount_inc_vat),0) INTO direct_paid FROM hr.client_receipts r WHERE r.contract_id=NEW.contract_id AND r.claim_id IS NULL AND r.installment_id IS NOT NULL;
 IF opening+direct_paid+previous_claims+net>gross_limit THEN RAISE EXCEPTION 'المطالبة تتجاوز المتبقي الإجمالي للعقد بعد التحصيلات السابقة'; END IF;
 END IF;
 RETURN NEW;
 END $function$;
CREATE OR REPLACE FUNCTION hr.auto_generate_client_claims()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'hr', 'pg_catalog'
AS $function$
declare inserted integer;
begin
 insert into hr.client_claims(contract_id,installment_id,claim_no,certificate_no,raised_at,amount_ex_vat,vat_amount,created_by,certificate_data)
 select c.id,i.id,'CLM-'||ref.code,'IPC-'||ref.code,ref.approved_on,
 round(due.net/(1+c.vat_rate),2),due.net-round(due.net/(1+c.vat_rate),2),i.pm_approved_by,
 jsonb_build_object(
  'contract_no',c.contract_no,'company',c.company,'customer',c.customer,'project_name',c.project_name,
  'project_manager',c.project_manager,'manager_name',i.pm_approved_name,'approved_on',ref.approved_on,
  'installment_no',i.installment_no,'title',i.title,'condition',i.description,'due_date',i.due_date,
  'payment_percent',i.payment_percent,'vat_rate',c.vat_rate,'contract_value',basis.total,
  'percentage_basis',coalesce(i.percentage_basis,basis.total),
  'previous_amount',prior.amount,'previous_vat',prior.vat,'previous_percent',prior.percent,
  'contractual_gross',hr.client_installment_contractual_gross(i.id),'opening_credit_inc_vat',coalesce(i.opening_credit_inc_vat,0),'direct_credit_inc_vat',coalesce((select sum(r.amount_inc_vat) from hr.client_receipts r where r.installment_id=i.id and r.claim_id is null),0),'net_due_inc_vat',due.net, 'item_count',(select count(*) from hr.client_installment_items t where t.installment_id=i.id)
 )
 from hr.client_installments i join hr.client_contracts c on c.id=i.contract_id
 cross join lateral (select hr.client_installment_net_due(i.id) as net) due
 cross join lateral (select (i.pm_approved_at at time zone 'Asia/Riyadh')::date as approved_on,
   to_char(i.pm_approved_at at time zone 'Asia/Riyadh','YYYYMMDD')||'-'||upper(left(c.id::text,8))||'-P'||lpad(i.sequence_no::text,2,'0') as code) ref
 cross join lateral (select c.base_ex_vat+coalesce(sum(case when a.kind='extra' then a.amount_ex_vat else -a.amount_ex_vat end),0) as total
  from hr.client_adjustments a where a.contract_id=c.id and a.approved_at is not null) basis
 cross join lateral (select coalesce(sum(cl.amount_ex_vat),0) as amount,coalesce(sum(cl.vat_amount),0) as vat,
  coalesce(sum(coalesce(pi.payment_percent,cl.amount_ex_vat*100/nullif(basis.total,0))),0) as percent
  from hr.client_claims cl join hr.client_installments pi on pi.id=cl.installment_id
  where cl.contract_id=c.id and cl.installment_id<>i.id and cl.status<>'cancelled'
    and (cl.certificate_no is not null or cl.status='issued')) prior
 where i.status='scheduled' and c.contract_status in ('active','completed') and i.sequence_no between 1 and 30 and due.net>0
 and i.pm_approved_at is not null and i.amount_ex_vat>0
 and (i.due_date is null or i.due_date<=ref.approved_on)
 and not exists(select 1 from hr.client_claims cl where cl.installment_id=i.id)
 on conflict(installment_id) do nothing;
 get diagnostics inserted=row_count;
 return inserted;
end $function$;

COMMIT;
