-- Add optional project-level metadata to the existing contract register.
-- Existing rows, receipts, claims, and access policies remain unchanged.
ALTER TABLE hr.client_contracts
 ADD COLUMN IF NOT EXISTS project_progress_percent numeric CHECK (project_progress_percent BETWEEN 0 AND 100),
 ADD COLUMN IF NOT EXISTS closure_date date,
 ADD COLUMN IF NOT EXISTS unit_count integer CHECK (unit_count > 0),
 ADD COLUMN IF NOT EXISTS unit_type text CHECK (unit_type IN ('فيلا','شقة','دور','مكتب','مسطح','أخرى')),
 ADD COLUMN IF NOT EXISTS actual_project_cost numeric CHECK (actual_project_cost >= 0),
 ADD COLUMN IF NOT EXISTS maintenance_percent numeric CHECK (maintenance_percent BETWEEN 0 AND 100);
