-- T-044. FR-WF-3 / FR-INT-3. CSV import jobs with validation report before write.

CREATE TABLE data_import (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  type text NOT NULL,
  status text NOT NULL DEFAULT 'validated',
  file_name text,
  report jsonb NOT NULL DEFAULT '{}'::jsonb,
  staged_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  confirmed_at timestamptz,
  confirmed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT data_import_type CHECK (type IN (
    'staff',
    'training',
    'children',
    'historic_records'
  )),
  CONSTRAINT data_import_status CHECK (status IN (
    'validated',
    'invalid',
    'confirmed',
    'cancelled'
  ))
);

CREATE INDEX data_import_tenant_created_idx ON data_import (tenant_id, created_at DESC);
CREATE INDEX data_import_tenant_status_idx ON data_import (tenant_id, status);

CREATE TRIGGER data_import_set_updated_at BEFORE UPDATE ON data_import
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE data_import ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_import FORCE ROW LEVEL SECURITY;

CREATE POLICY data_import_isolation ON data_import
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'tenant_admin',
      'registered_manager',
      'responsible_individual'
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'tenant_admin',
      'registered_manager',
      'responsible_individual'
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE data_import TO inkfish_app;
