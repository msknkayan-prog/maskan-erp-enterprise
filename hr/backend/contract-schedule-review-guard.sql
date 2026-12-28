-- Production migration: permit a sourced contractual schedule on a review-held contract.
-- Actual stage certification, allocation confirmation, receipts and claims remain frozen.
CREATE OR REPLACE FUNCTION hr.prevent_unreviewed_contract_financial_movement()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'hr' AS $function$
BEGIN
 IF EXISTS (SELECT 1 FROM hr.client_contracts c WHERE c.id=NEW.contract_id AND c.notes ~ '(^|\n)مراجعة إلزامية قبل المطالبة:') THEN
  IF TG_TABLE_NAME='client_installments' AND TG_OP='INSERT' THEN
   IF NEW.status='scheduled' AND coalesce(NEW.progress_percent,0)=0 AND NEW.pm_approved_at IS NULL AND NEW.pm_approved_by IS NULL AND NEW.pm_approved_name IS NULL AND NEW.opening_credit_confirmed_at IS NULL AND NEW.opening_credit_inc_vat IS NULL AND NEW.source_document_id IS NOT NULL AND coalesce(btrim(NEW.source_excerpt),'')<>'' AND NEW.payment_percent>0 AND NEW.milestone_type='verified_pdf_schedule' AND EXISTS (SELECT 1 FROM hr.client_documents d WHERE d.id=NEW.source_document_id AND d.contract_id=NEW.contract_id AND d.document_type='contract' AND d.deleted_at IS NULL) THEN
    RETURN NEW;
   END IF;
  END IF;
  RAISE EXCEPTION 'العقد معتمد إدارياً؛ المطالبات والحركات المالية مجمدة لحين استكمال المراجعة' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $function$;
