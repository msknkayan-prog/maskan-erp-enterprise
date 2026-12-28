-- Project-level claim numbering; do not rewrite any existing official claim number.
ALTER TABLE hr.client_claims ADD COLUMN IF NOT EXISTS project_claim_key text;
ALTER TABLE hr.client_claims ADD COLUMN IF NOT EXISTS project_claim_prefix text;
ALTER TABLE hr.client_claims ADD COLUMN IF NOT EXISTS project_claim_sequence integer;
CREATE UNIQUE INDEX IF NOT EXISTS client_claims_project_sequence_once ON hr.client_claims(project_claim_key,project_claim_sequence) WHERE project_claim_sequence IS NOT NULL;

CREATE OR REPLACE FUNCTION hr.assign_project_claim_number() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO pg_catalog,hr AS $$
DECLARE c hr.client_contracts%ROWTYPE;
        project_key text;
        prefix text;
        next_no integer;
BEGIN
  -- A single transaction lock prevents duplicate numbers during concurrent
  -- automatic reconciliation and does not consume a number on conflict.
  PERFORM pg_advisory_xact_lock(hashtextextended('maskan:project-claim-number',0));
  IF EXISTS (SELECT 1 FROM hr.client_claims WHERE installment_id=NEW.installment_id) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO STRICT c FROM hr.client_contracts WHERE id=NEW.contract_id;
  project_key := CASE WHEN nullif(btrim(c.project_record_id),'') IS NOT NULL
    THEN 'project:'||btrim(c.project_record_id) ELSE 'contract:'||c.id::text END;
  SELECT greatest(coalesce(max(cl.project_claim_sequence),0),count(*)::integer)+1,
         min(cl.project_claim_prefix)
    INTO next_no,prefix
    FROM hr.client_claims cl JOIN hr.client_contracts contract ON contract.id=cl.contract_id
    WHERE coalesce(cl.project_claim_key,CASE WHEN nullif(btrim(contract.project_record_id),'') IS NOT NULL
      THEN 'project:'||btrim(contract.project_record_id) ELSE 'contract:'||contract.id::text END)=project_key;
  IF prefix IS NULL THEN
    prefix := 'CLM-'||coalesce(nullif(btrim(c.contract_no),''),upper(left(c.id::text,8)));
    IF EXISTS (SELECT 1 FROM hr.client_claims cl WHERE cl.project_claim_prefix=prefix AND cl.project_claim_key<>project_key)
       OR EXISTS (SELECT 1 FROM hr.client_claims cl WHERE cl.claim_no=prefix||'-'||lpad(next_no::text,greatest(3,length(next_no::text)),'0')) THEN
      prefix := prefix||'-'||upper(md5(project_key));
    END IF;
  END IF;
  NEW.project_claim_key := project_key;
  NEW.project_claim_prefix := prefix;
  NEW.project_claim_sequence := next_no;
  NEW.claim_no := prefix||'-'||lpad(next_no::text,greatest(3,length(next_no::text)),'0');
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS maskan_project_claim_number ON hr.client_claims;
CREATE TRIGGER maskan_project_claim_number BEFORE INSERT ON hr.client_claims FOR EACH ROW EXECUTE FUNCTION hr.assign_project_claim_number();

-- Delivery/print events use the existing immutable audit journal, not mutation of amounts.
CREATE INDEX IF NOT EXISTS audit_client_claim_delivery_idx ON hr.audit(record_id,action,at DESC)
 WHERE action IN ('client_claim_print_confirmed','client_claim_email_prepared','client_claim_email_confirmed');
