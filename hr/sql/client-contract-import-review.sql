CREATE TABLE IF NOT EXISTS hr.client_contract_import_review (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_file_id text NOT NULL,
 source_version integer NOT NULL CHECK (source_version >= 0),
 source_row integer NOT NULL CHECK (source_row >= 2),
 company text NOT NULL,
 customer text NOT NULL,
 project_name text NOT NULL,
 source_contract_no text,
 project_record_ids text[] NOT NULL CHECK (cardinality(project_record_ids) > 0),
 alias_of_row integer CHECK (alias_of_row IS NULL OR (alias_of_row >= 2 AND alias_of_row <> source_row)),
 possible_existing_contract_id uuid REFERENCES hr.client_contracts(id) ON DELETE SET NULL,
 source_values jsonb NOT NULL CHECK (jsonb_typeof(source_values)='object'),
 review_reasons text[] NOT NULL CHECK (cardinality(review_reasons) > 0),
 imported_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(source_file_id,source_version,source_row)
);
ALTER TABLE hr.client_contract_import_review ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE hr.client_contract_import_review FROM PUBLIC, anon, authenticated, service_role;
CREATE INDEX IF NOT EXISTS client_contract_import_review_company_idx ON hr.client_contract_import_review(company);
COMMENT ON TABLE hr.client_contract_import_review IS 'Source-faithful historical contract intake; pending verification only. Never used to issue claims or book receipts.';
