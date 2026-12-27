-- Allow preservation of original imported signed PDFs up to 16 MiB.
-- Ordinary manual upload limits remain unchanged in the application.
ALTER TABLE hr.client_contract_import_documents DROP CONSTRAINT client_contract_import_documents_size_check, ADD CONSTRAINT client_contract_import_documents_size_check CHECK (size BETWEEN 1 AND 16777216);
ALTER TABLE hr.client_documents DROP CONSTRAINT client_documents_size_check, ADD CONSTRAINT client_documents_size_check CHECK (size BETWEEN 1 AND 16777216);
