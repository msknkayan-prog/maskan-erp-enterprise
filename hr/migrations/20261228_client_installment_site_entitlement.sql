-- Persist site entitlement independently of cash and claim generation.
ALTER TABLE hr.client_installments
 ADD COLUMN IF NOT EXISTS site_due_confirmed_at timestamptz,
 ADD COLUMN IF NOT EXISTS site_due_confirmed_by text,
 ADD COLUMN IF NOT EXISTS site_due_confirmed_name text,
 ADD COLUMN IF NOT EXISTS site_due_date date,
 ADD COLUMN IF NOT EXISTS site_due_revoked_at timestamptz,
 ADD COLUMN IF NOT EXISTS site_due_revoked_by text,
 ADD COLUMN IF NOT EXISTS site_due_revoked_reason text;
-- Preserve genuine earlier project-manager approvals only (never infer from receipts or progress).
UPDATE hr.client_installments
 SET site_due_confirmed_at=pm_approved_at,site_due_confirmed_by=pm_approved_by,
     site_due_confirmed_name=pm_approved_name,site_due_date=coalesce(due_date,(pm_approved_at AT TIME ZONE 'Asia/Riyadh')::date)
 WHERE pm_approved_at IS NOT NULL AND site_due_confirmed_at IS NULL AND site_due_revoked_at IS NULL;
