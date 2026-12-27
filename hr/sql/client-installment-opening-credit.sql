ALTER TABLE hr.client_installments ADD COLUMN IF NOT EXISTS opening_credit_inc_vat numeric CHECK(opening_credit_inc_vat IS NULL OR opening_credit_inc_vat>=0), ADD COLUMN IF NOT EXISTS opening_credit_confirmed_at timestamptz, ADD COLUMN IF NOT EXISTS opening_credit_confirmed_by text;
CREATE OR REPLACE FUNCTION hr.client_installment_net_due(p_id uuid) RETURNS numeric LANGUAGE sql STABLE SET search_path TO 'hr','pg_catalog' AS $fn$
 SELECT CASE
  WHEN coalesce(c.retention_percent,0)>0 THEN NULL
  WHEN EXISTS (SELECT 1 FROM hr.client_receipts r WHERE r.contract_id=c.id AND r.claim_id IS NULL) THEN NULL
  WHEN coalesce(c.opening_received,0)>0 AND (i.opening_credit_confirmed_at IS NULL OR EXISTS(SELECT 1 FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled' AND (x.opening_credit_confirmed_at IS NULL OR x.opening_credit_inc_vat IS NULL OR x.opening_credit_inc_vat>round(x.amount_ex_vat*(1+c.vat_rate),2))) OR (SELECT coalesce(sum(x.opening_credit_inc_vat),0) FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled')<>c.opening_received) THEN NULL
  WHEN coalesce(c.opening_received,0)=0 AND coalesce(i.opening_credit_inc_vat,0)>0 THEN NULL
  ELSE greatest(0,round(i.amount_ex_vat*(1+c.vat_rate),2)-coalesce(i.opening_credit_inc_vat,0)) END
 FROM hr.client_installments i JOIN hr.client_contracts c ON c.id=i.contract_id WHERE i.id=p_id
$fn$;
CREATE OR REPLACE FUNCTION hr.guard_client_installment_net_approval() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'hr','pg_catalog' AS $fn$
 DECLARE net numeric; gross_limit numeric; previous_claims numeric; opening numeric;
 BEGIN
 IF OLD.pm_approved_at IS NULL AND NEW.pm_approved_at IS NOT NULL THEN
 PERFORM 1 FROM hr.client_contracts WHERE id=NEW.contract_id FOR UPDATE;
 net:=hr.client_installment_net_due(NEW.id);
 IF net IS NULL THEN RAISE EXCEPTION 'راجع توزيع الرصيد الافتتاحي أو حجز الضمان أو التحصيلات غير المرتبطة قبل اعتماد الاستحقاق'; END IF;
 IF net<=0 THEN RAISE EXCEPTION 'الدفعة مغطاة بالرصيد السابق؛ لا يوجد مبلغ جديد للمطالبة'; END IF;
 SELECT coalesce(c.opening_received,0),round((c.base_ex_vat+coalesce((SELECT sum(CASE WHEN a.kind='extra' THEN a.amount_ex_vat ELSE -a.amount_ex_vat END) FROM hr.client_adjustments a WHERE a.contract_id=c.id AND a.approved_at IS NOT NULL),0))*(1+c.vat_rate),2) INTO opening,gross_limit FROM hr.client_contracts c WHERE c.id=NEW.contract_id;
 SELECT coalesce(sum(cl.amount_inc_vat),0) INTO previous_claims FROM hr.client_claims cl WHERE cl.contract_id=NEW.contract_id AND cl.status<>'cancelled';
 IF opening+previous_claims+net>gross_limit THEN RAISE EXCEPTION 'المطالبة تتجاوز المتبقي الإجمالي للعقد بعد الرصيد السابق'; END IF;
 END IF;
 RETURN NEW;
 END $fn$;
DROP TRIGGER IF EXISTS guard_client_installment_net_approval ON hr.client_installments;
CREATE TRIGGER guard_client_installment_net_approval BEFORE UPDATE OF pm_approved_at ON hr.client_installments FOR EACH ROW EXECUTE FUNCTION hr.guard_client_installment_net_approval();
CREATE OR REPLACE FUNCTION hr.limit_client_installments_to_ten()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'hr', 'pg_catalog'
AS $function$
declare number_existing int;
begin
 perform 1 from hr.client_contracts where id=new.contract_id for update;
 select count(*) into number_existing from hr.client_installments where contract_id=new.contract_id;
 if number_existing>=30 then raise exception 'maximum 30 installments per contract';end if;
 return new;
end $function$
;
CREATE OR REPLACE FUNCTION hr.number_client_installment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'hr', 'pg_catalog'
AS $function$
declare seq int; code text;
begin
 perform 1 from hr.client_contracts where id=new.contract_id for update;
 if new.sequence_no is null then
  select coalesce(max(sequence_no),0)+1 into seq from hr.client_installments where contract_id=new.contract_id;
  new.sequence_no:=seq;
 end if;
 if new.sequence_no>30 then raise exception 'maximum 30 installments per contract';end if;
 if new.installment_no is null or btrim(new.installment_no)='' then
  select contract_no into code from hr.client_contracts where id=new.contract_id;
  new.installment_no:=code||'-P'||lpad(new.sequence_no::text,2,'0');
 end if;
 return new;
end $function$
;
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
  'contractual_gross',round(i.amount_ex_vat*(1+c.vat_rate),2),'opening_credit_inc_vat',coalesce(i.opening_credit_inc_vat,0),'net_due_inc_vat',due.net, 'item_count',(select count(*) from hr.client_installment_items t where t.installment_id=i.id)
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
end $function$
;
REVOKE ALL ON FUNCTION hr.client_installment_net_due(uuid),hr.guard_client_installment_net_approval() FROM PUBLIC;
CREATE OR REPLACE FUNCTION hr.client_installment_contractual_gross(p_id uuid) RETURNS numeric LANGUAGE sql STABLE SET search_path TO 'hr','pg_catalog' AS $fn$
 SELECT round((p.prior+i.amount_ex_vat)*(1+c.vat_rate),2)-round(p.prior*(1+c.vat_rate),2)
 FROM hr.client_installments i JOIN hr.client_contracts c ON c.id=i.contract_id
 CROSS JOIN LATERAL (SELECT coalesce(sum(x.amount_ex_vat),0) AS prior FROM hr.client_installments x WHERE x.contract_id=i.contract_id AND x.status='scheduled' AND x.sequence_no<i.sequence_no)p WHERE i.id=p_id
$fn$;
CREATE OR REPLACE FUNCTION hr.client_installment_net_due(p_id uuid) RETURNS numeric LANGUAGE sql STABLE SET search_path TO 'hr','pg_catalog' AS $fn$
 SELECT CASE
  WHEN coalesce(c.retention_percent,0)>0 THEN NULL
  WHEN EXISTS (SELECT 1 FROM hr.client_receipts r WHERE r.contract_id=c.id AND r.claim_id IS NULL) THEN NULL
  WHEN coalesce(c.opening_received,0)>0 AND (i.opening_credit_confirmed_at IS NULL OR EXISTS(SELECT 1 FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled' AND (x.opening_credit_confirmed_at IS NULL OR x.opening_credit_inc_vat IS NULL OR x.opening_credit_inc_vat>hr.client_installment_contractual_gross(x.id))) OR (SELECT coalesce(sum(x.opening_credit_inc_vat),0) FROM hr.client_installments x WHERE x.contract_id=c.id AND x.status='scheduled')<>c.opening_received) THEN NULL
  WHEN coalesce(c.opening_received,0)=0 AND coalesce(i.opening_credit_inc_vat,0)>0 THEN NULL
  ELSE greatest(0,hr.client_installment_contractual_gross(i.id)-coalesce(i.opening_credit_inc_vat,0)) END
 FROM hr.client_installments i JOIN hr.client_contracts c ON c.id=i.contract_id WHERE i.id=p_id
$fn$;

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
  'contractual_gross',hr.client_installment_contractual_gross(i.id),'opening_credit_inc_vat',coalesce(i.opening_credit_inc_vat,0),'net_due_inc_vat',due.net, 'item_count',(select count(*) from hr.client_installment_items t where t.installment_id=i.id)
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
end $function$
;

REVOKE ALL ON FUNCTION hr.client_installment_contractual_gross(uuid) FROM PUBLIC;
