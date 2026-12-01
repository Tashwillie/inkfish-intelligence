-- T-066. FR-CMP-4. DECISION-12.
-- The manager logs the independent visit and the report. There is no visitor sign-in.
-- A recommendation becomes a compliance action.

CREATE TABLE reg44_visit (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  visited_on date NOT NULL,
  visitor_name text NOT NULL,
  visit_type text NOT NULL,
  children_spoken_to integer NOT NULL DEFAULT 0,
  children_living_there integer NOT NULL DEFAULT 0,
  report_received_on date,
  sent_to_ofsted_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reg44_visit_name_len CHECK (char_length(visitor_name) BETWEEN 1 AND 120),
  CONSTRAINT reg44_visit_type CHECK (visit_type IN ('announced', 'unannounced')),
  CONSTRAINT reg44_visit_counts CHECK (
    children_spoken_to >= 0
    AND children_living_there >= 0
    AND children_spoken_to <= children_living_there
  ),
  CONSTRAINT reg44_visit_report CHECK (report_received_on IS NULL OR report_received_on >= visited_on),
  CONSTRAINT reg44_visit_ofsted CHECK (
    sent_to_ofsted_on IS NULL
    OR (report_received_on IS NOT NULL AND sent_to_ofsted_on >= report_received_on)
  )
);

CREATE INDEX reg44_visit_tenant_home_idx ON reg44_visit (tenant_id, home_id, visited_on DESC);

CREATE TABLE reg44_recommendation (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  visit_id uuid NOT NULL REFERENCES reg44_visit (id),
  home_id uuid NOT NULL REFERENCES home (id),
  body text NOT NULL,
  standard_code text NOT NULL,
  owner_id uuid NOT NULL REFERENCES app_user (id),
  due_on date NOT NULL,
  response text,
  status text NOT NULL DEFAULT 'open',
  action_id uuid REFERENCES compliance_action (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reg44_recommendation_body_len CHECK (char_length(body) BETWEEN 1 AND 2000),
  CONSTRAINT reg44_recommendation_response_len CHECK (response IS NULL OR char_length(response) BETWEEN 1 AND 2000),
  CONSTRAINT reg44_recommendation_standard CHECK (standard_code ~ '^QS[1-9]$'),
  CONSTRAINT reg44_recommendation_status CHECK (status IN ('open', 'in_progress', 'closed'))
);

CREATE INDEX reg44_recommendation_tenant_visit_idx ON reg44_recommendation (tenant_id, visit_id);
CREATE INDEX reg44_recommendation_tenant_status_idx ON reg44_recommendation (tenant_id, status, due_on);

CREATE TRIGGER reg44_visit_set_updated_at BEFORE UPDATE ON reg44_visit
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER reg44_recommendation_set_updated_at BEFORE UPDATE ON reg44_recommendation
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE reg44_visit ENABLE ROW LEVEL SECURITY;
ALTER TABLE reg44_visit FORCE ROW LEVEL SECURITY;
ALTER TABLE reg44_recommendation ENABLE ROW LEVEL SECURITY;
ALTER TABLE reg44_recommendation FORCE ROW LEVEL SECURITY;

CREATE POLICY reg44_visit_isolation ON reg44_visit
  USING (inkfish_can_read_compliance(tenant_id, home_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN ('registered_manager', 'responsible_individual')
    AND (inkfish_current_role() = 'responsible_individual' OR inkfish_home_in_scope(home_id))
  );

CREATE POLICY reg44_recommendation_isolation ON reg44_recommendation
  USING (inkfish_can_read_compliance(tenant_id, home_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN ('registered_manager', 'responsible_individual')
    AND (inkfish_current_role() = 'responsible_individual' OR inkfish_home_in_scope(home_id))
  );

GRANT SELECT, INSERT, UPDATE ON TABLE reg44_visit TO inkfish_app;
GRANT SELECT, INSERT, UPDATE ON TABLE reg44_recommendation TO inkfish_app;
REVOKE DELETE ON TABLE reg44_visit FROM inkfish_app;
REVOKE DELETE ON TABLE reg44_recommendation FROM inkfish_app;
