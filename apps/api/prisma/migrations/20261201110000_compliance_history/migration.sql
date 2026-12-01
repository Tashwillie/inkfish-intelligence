-- T-060. FR-CMP-6.
-- Framework, evaluation area, criterion, criterion_standard and evidence_rule
-- already exist from T-022. This adds pack versions, runs, result history and actions.
-- Status words are red, amber and green, matching the rules package.
-- Rule results are append-only: the application role can insert and select only.

CREATE TABLE rule_pack_version (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  pack_id text NOT NULL,
  version text NOT NULL,
  git_sha text,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rule_pack_version_pack_len CHECK (char_length(pack_id) BETWEEN 1 AND 80),
  CONSTRAINT rule_pack_version_version_len CHECK (char_length(version) BETWEEN 1 AND 40),
  CONSTRAINT rule_pack_version_sha_len CHECK (git_sha IS NULL OR char_length(git_sha) BETWEEN 7 AND 64),
  CONSTRAINT rule_pack_version_unique UNIQUE (tenant_id, pack_id, version)
);

CREATE INDEX rule_pack_version_tenant_idx ON rule_pack_version (tenant_id, pack_id);

CREATE TABLE rule_run (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  pack_version_id uuid NOT NULL REFERENCES rule_pack_version (id),
  trigger text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rule_run_trigger CHECK (trigger IN ('nightly', 'on_save')),
  CONSTRAINT rule_run_finished CHECK (finished_at IS NULL OR finished_at >= started_at)
);

CREATE INDEX rule_run_tenant_started_idx ON rule_run (tenant_id, started_at DESC);

CREATE TABLE rule_result (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  run_id uuid NOT NULL REFERENCES rule_run (id),
  rule_code text NOT NULL,
  regulation_reference text NOT NULL,
  scope_type text NOT NULL,
  scope_id uuid NOT NULL,
  home_id uuid NOT NULL REFERENCES home (id),
  status text NOT NULL,
  explanation text NOT NULL,
  evidence_record_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT rule_result_code_len CHECK (char_length(rule_code) BETWEEN 1 AND 80),
  CONSTRAINT rule_result_regulation_len CHECK (char_length(regulation_reference) BETWEEN 1 AND 80),
  CONSTRAINT rule_result_explanation_len CHECK (char_length(explanation) BETWEEN 1 AND 4000),
  CONSTRAINT rule_result_scope CHECK (scope_type IN ('home', 'child')),
  CONSTRAINT rule_result_home_scope CHECK (scope_type <> 'home' OR scope_id = home_id),
  CONSTRAINT rule_result_status CHECK (status IN ('red', 'amber', 'green'))
);

CREATE INDEX rule_result_tenant_run_idx ON rule_result (tenant_id, run_id);
CREATE INDEX rule_result_tenant_home_idx ON rule_result (tenant_id, home_id, status);
CREATE INDEX rule_result_tenant_scope_idx ON rule_result (tenant_id, scope_type, scope_id);

CREATE TABLE compliance_action (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  source text NOT NULL,
  source_id uuid,
  owner_id uuid NOT NULL REFERENCES app_user (id),
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open',
  closed_at timestamptz,
  closed_evidence text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT compliance_action_source CHECK (source IN ('rule_result', 'record', 'reg44')),
  CONSTRAINT compliance_action_status CHECK (status IN ('open', 'closed')),
  CONSTRAINT compliance_action_closed CHECK (
    (status = 'open' AND closed_at IS NULL)
    OR (status = 'closed' AND closed_at IS NOT NULL)
  ),
  CONSTRAINT compliance_action_evidence_len CHECK (
    closed_evidence IS NULL OR char_length(closed_evidence) BETWEEN 1 AND 2000
  )
);

CREATE INDEX compliance_action_tenant_home_idx ON compliance_action (tenant_id, home_id, status, due_at);
CREATE INDEX compliance_action_tenant_owner_idx ON compliance_action (tenant_id, owner_id, status);

CREATE TRIGGER rule_pack_version_set_updated_at BEFORE UPDATE ON rule_pack_version
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER rule_run_set_updated_at BEFORE UPDATE ON rule_run
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER compliance_action_set_updated_at BEFORE UPDATE ON compliance_action
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

-- Results name a home so policies do not join the child table.
CREATE OR REPLACE FUNCTION inkfish_can_read_compliance(target_tenant uuid, target_home uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    target_tenant = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN ('registered_manager', 'shift_lead')
        AND inkfish_home_in_scope(target_home)
      )
    );
$$;

CREATE OR REPLACE FUNCTION inkfish_can_write_compliance(target_tenant uuid, target_home uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    target_tenant = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN (
          'registered_manager',
          'shift_lead',
          'residential_support_worker'
        )
        AND inkfish_home_in_scope(target_home)
      )
    );
$$;

GRANT EXECUTE ON FUNCTION inkfish_can_read_compliance(uuid, uuid) TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_can_write_compliance(uuid, uuid) TO inkfish_app;

ALTER TABLE rule_pack_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE rule_pack_version FORCE ROW LEVEL SECURITY;
ALTER TABLE rule_run ENABLE ROW LEVEL SECURITY;
ALTER TABLE rule_run FORCE ROW LEVEL SECURITY;
ALTER TABLE rule_result ENABLE ROW LEVEL SECURITY;
ALTER TABLE rule_result FORCE ROW LEVEL SECURITY;
ALTER TABLE compliance_action ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_action FORCE ROW LEVEL SECURITY;

-- Pack versions are framework data: anyone in the tenant may read them.
CREATE POLICY rule_pack_version_isolation ON rule_pack_version
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN ('responsible_individual', 'tenant_admin')
  );

CREATE POLICY rule_run_isolation ON rule_run
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'responsible_individual',
      'registered_manager',
      'shift_lead'
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'responsible_individual',
      'registered_manager',
      'shift_lead',
      'residential_support_worker'
    )
  );

CREATE POLICY rule_result_isolation ON rule_result
  USING (inkfish_can_read_compliance(tenant_id, home_id))
  WITH CHECK (inkfish_can_write_compliance(tenant_id, home_id));

CREATE POLICY compliance_action_isolation ON compliance_action
  USING (
    inkfish_can_read_compliance(tenant_id, home_id)
    OR (
      tenant_id = inkfish_current_tenant_id()
      AND owner_id = inkfish_current_user_id()
    )
  )
  WITH CHECK (inkfish_can_write_compliance(tenant_id, home_id));

GRANT SELECT, INSERT, UPDATE ON TABLE rule_pack_version TO inkfish_app;
GRANT SELECT, INSERT, UPDATE ON TABLE rule_run TO inkfish_app;
GRANT SELECT, INSERT ON TABLE rule_result TO inkfish_app;
REVOKE UPDATE, DELETE ON TABLE rule_result FROM inkfish_app;
GRANT SELECT, INSERT, UPDATE ON TABLE compliance_action TO inkfish_app;
REVOKE DELETE ON TABLE compliance_action FROM inkfish_app;
