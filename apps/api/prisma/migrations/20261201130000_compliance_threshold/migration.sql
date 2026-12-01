-- T-063. FR-CMP-5. Editable notification thresholds. Defaults are operational, not a legal finding.

CREATE TABLE compliance_threshold (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  code text NOT NULL,
  label text NOT NULL,
  value_int integer NOT NULL,
  unit text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT compliance_threshold_code CHECK (code IN (
    'missing_episodes',
    'restraint_count',
    'voice_interval_days',
    'return_interview_hours',
    'supervision_interval_weeks',
    'log_signoff_hours'
  )),
  CONSTRAINT compliance_threshold_value CHECK (value_int BETWEEN 1 AND 365),
  CONSTRAINT compliance_threshold_label_len CHECK (char_length(label) BETWEEN 1 AND 120),
  CONSTRAINT compliance_threshold_unit CHECK (unit IN ('count', 'days', 'hours', 'weeks')),
  CONSTRAINT compliance_threshold_unique UNIQUE (tenant_id, code)
);

CREATE INDEX compliance_threshold_tenant_idx ON compliance_threshold (tenant_id);

CREATE TRIGGER compliance_threshold_set_updated_at BEFORE UPDATE ON compliance_threshold
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE compliance_threshold ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_threshold FORCE ROW LEVEL SECURITY;

CREATE POLICY compliance_threshold_isolation ON compliance_threshold
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
  );

GRANT SELECT, INSERT, UPDATE ON TABLE compliance_threshold TO inkfish_app;
REVOKE DELETE ON TABLE compliance_threshold FROM inkfish_app;
