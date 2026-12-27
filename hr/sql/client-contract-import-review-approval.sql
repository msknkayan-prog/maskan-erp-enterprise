ALTER TABLE hr.client_contract_import_review
 ADD COLUMN review_data jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(review_data)='object'),
 ADD COLUMN review_revision integer NOT NULL DEFAULT 0 CHECK (review_revision>=0),
 ADD COLUMN review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','linked')),
 ADD COLUMN review_note text NOT NULL DEFAULT '',
 ADD COLUMN reviewed_at timestamptz,
 ADD COLUMN reviewed_by text,
 ADD COLUMN approved_contract_id uuid REFERENCES hr.client_contracts(id) ON DELETE RESTRICT,
 ADD COLUMN approved_at timestamptz,
 ADD COLUMN approved_by text,
 ADD CONSTRAINT client_contract_import_review_resolution CHECK
 ((review_status='pending' AND approved_contract_id IS NULL AND approved_at IS NULL AND approved_by IS NULL)
 OR (review_status IN ('approved','linked') AND alias_of_row IS NULL AND approved_contract_id IS NOT NULL AND approved_at IS NOT NULL AND approved_by IS NOT NULL));
CREATE UNIQUE INDEX client_contract_import_review_created_once_idx ON hr.client_contract_import_review(approved_contract_id) WHERE review_status='approved';
CREATE INDEX client_contract_import_review_status_idx ON hr.client_contract_import_review(review_status);
COMMENT ON COLUMN hr.client_contract_import_review.review_data IS 'Reviewer draft; original source_values is retained unchanged.';
COMMENT ON COLUMN hr.client_contract_import_review.approved_contract_id IS 'Financial contract created or linked by an explicitly authorized reviewer. Never automatically issues claims.';