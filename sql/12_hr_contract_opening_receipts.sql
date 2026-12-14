-- Opening balances are historical receipts as of a documented cutoff, not new payments.
ALTER TABLE hr.client_contracts
 ADD COLUMN IF NOT EXISTS opening_received numeric(16,2) NOT NULL DEFAULT 0 CHECK (opening_received>=0),
 ADD COLUMN IF NOT EXISTS opening_received_date date;
ALTER TABLE hr.client_contracts ADD CONSTRAINT client_opening_received_date_required CHECK (opening_received=0 OR opening_received_date IS NOT NULL);
ALTER TABLE hr.client_receipts ADD COLUMN IF NOT EXISTS request_key uuid;
CREATE UNIQUE INDEX IF NOT EXISTS client_receipt_request_key_uq ON hr.client_receipts(contract_id,request_key) WHERE request_key IS NOT NULL;
