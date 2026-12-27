-- Archive only unapproved imported review records; retain all source data and attachments.
ALTER TABLE hr.client_contract_import_review
 ADD COLUMN IF NOT EXISTS archived_at timestamptz,
 ADD COLUMN IF NOT EXISTS archived_by text;
ALTER TABLE hr.client_contract_import_review
 DROP CONSTRAINT client_contract_import_review_review_status_check,
 DROP CONSTRAINT client_contract_import_review_resolution,
 ADD CONSTRAINT client_contract_import_review_review_status_check
 CHECK (review_status IN ('pending','approved','linked','archived')),
 ADD CONSTRAINT client_contract_import_review_resolution
 CHECK (
  (review_status='pending' AND approved_contract_id IS NULL AND approved_at IS NULL AND approved_by IS NULL AND archived_at IS NULL AND archived_by IS NULL)
  OR (review_status='archived' AND alias_of_row IS NULL AND approved_contract_id IS NULL AND approved_at IS NULL AND approved_by IS NULL AND archived_at IS NOT NULL AND archived_by IS NOT NULL)
  OR (review_status IN ('approved','linked') AND alias_of_row IS NULL AND approved_contract_id IS NOT NULL AND approved_at IS NOT NULL AND approved_by IS NOT NULL AND archived_at IS NULL AND archived_by IS NULL)
 );
