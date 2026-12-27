-- Add the original Excel metadata without altering existing financial records.
ALTER TABLE hr.client_contracts ADD COLUMN IF NOT EXISTS proposed_project_name text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS department text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS site_engineer text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS proposed_department text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS contract_addendum text NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS contract_attachment_reference text NOT NULL DEFAULT '';
