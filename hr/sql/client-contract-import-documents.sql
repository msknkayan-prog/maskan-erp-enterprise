CREATE TABLE IF NOT EXISTS hr.client_contract_import_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 review_id uuid NOT NULL REFERENCES hr.client_contract_import_review(id) ON DELETE RESTRICT,
 name text NOT NULL, mime text NOT NULL CHECK (mime IN ('application/pdf','image/jpeg','image/png')),
 size integer NOT NULL CHECK (size BETWEEN 1 AND 8388608),
 blob_key text NOT NULL UNIQUE REFERENCES hr.blobs(key) ON DELETE RESTRICT,
 content_hash text NOT NULL CHECK (length(content_hash)=64),
 document_type text NOT NULL CHECK (document_type IN ('contract','contract_appendix')),
 uploaded_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 financial_document_id uuid REFERENCES hr.client_documents(id) ON DELETE RESTRICT,
 deleted_at timestamptz, deleted_by text
);
CREATE UNIQUE INDEX IF NOT EXISTS client_import_document_hash_unique ON hr.client_contract_import_documents(review_id,document_type,content_hash) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS client_import_document_review_idx ON hr.client_contract_import_documents(review_id);
ALTER TABLE hr.client_contract_import_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hr.client_contract_import_documents FROM PUBLIC, anon, authenticated, service_role;
