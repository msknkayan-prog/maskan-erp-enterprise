ALTER TABLE hr.client_contracts ADD COLUMN IF NOT EXISTS project_record_id text;
CREATE INDEX IF NOT EXISTS client_contracts_project_record_idx ON hr.client_contracts(project_record_id);
WITH links AS (
 SELECT c.id,min(p.id) project_id
 FROM hr.client_contracts c JOIN hr.records p ON p.module='projects'
 AND coalesce(p.data::jsonb->>'_deleted','false') NOT IN ('true','1')
 AND coalesce(p.data::jsonb->>'_archived','false') NOT IN ('true','1')
 AND trim(p.data::jsonb->>'name')=trim(c.project_name)
 AND (p.company=c.company OR coalesce(p.data::jsonb->'_shared_companies','[]'::jsonb) ? c.company)
 WHERE c.project_record_id IS NULL GROUP BY c.id HAVING count(*)=1
) UPDATE hr.client_contracts c SET project_record_id=links.project_id FROM links WHERE c.id=links.id;
CREATE OR REPLACE FUNCTION hr.bind_contract_project_reference() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,hr AS $$
DECLARE match_count int; found_id text; found_name text;
BEGIN
 IF NEW.project_record_id IS NOT NULL AND trim(NEW.project_record_id)<>'' THEN
  SELECT p.id,p.data::jsonb->>'name' INTO found_id,found_name FROM hr.records p WHERE p.id=NEW.project_record_id AND p.module='projects' AND (p.company=NEW.company OR coalesce(p.data::jsonb->'_shared_companies','[]'::jsonb) ? NEW.company) AND coalesce(p.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(p.data::jsonb->>'_archived','false') NOT IN ('true','1');
  IF found_id IS NULL THEN RAISE EXCEPTION 'مرجع المشروع غير موجود أو خارج شركة العقد'; END IF;
  NEW.project_name=found_name;
 ELSE
  SELECT count(*),min(p.id),min(p.data::jsonb->>'name') INTO match_count,found_id,found_name FROM hr.records p WHERE p.module='projects' AND trim(p.data::jsonb->>'name')=trim(NEW.project_name) AND (p.company=NEW.company OR coalesce(p.data::jsonb->'_shared_companies','[]'::jsonb) ? NEW.company) AND coalesce(p.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(p.data::jsonb->>'_archived','false') NOT IN ('true','1');
  IF match_count=1 THEN NEW.project_record_id=found_id;NEW.project_name=found_name; ELSE NEW.project_record_id=NULL; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bind_contract_project_reference BEFORE INSERT OR UPDATE OF project_record_id,project_name,company ON hr.client_contracts FOR EACH ROW EXECUTE FUNCTION hr.bind_contract_project_reference();
CREATE OR REPLACE FUNCTION hr.sync_contract_project_label() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,hr AS $$
BEGIN
 IF NEW.module='projects' AND OLD.data::jsonb->>'name' IS DISTINCT FROM NEW.data::jsonb->>'name' AND coalesce(NEW.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(NEW.data::jsonb->>'_archived','false') NOT IN ('true','1') THEN
  UPDATE hr.client_contracts SET project_name=NEW.data::jsonb->>'name' WHERE project_record_id=NEW.id AND project_name IS DISTINCT FROM NEW.data::jsonb->>'name';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sync_contract_project_label AFTER UPDATE OF data ON hr.records FOR EACH ROW WHEN (NEW.module='projects') EXECUTE FUNCTION hr.sync_contract_project_label();