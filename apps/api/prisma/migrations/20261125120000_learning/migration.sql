-- T-050. FR-LMS-1. Learning schema: course catalogue, SCORM packages, assignments, attempts, certificates.

CREATE TABLE course (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  title text NOT NULL,
  category text NOT NULL,
  mandatory_for_roles text[] NOT NULL DEFAULT '{}',
  refresher_months integer,
  provider text,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_title_len CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT course_category CHECK (category IN (
    'safeguarding',
    'physical_intervention',
    'medication',
    'first_aid',
    'fire_safety',
    'data_protection',
    'induction',
    'other'
  )),
  CONSTRAINT course_status CHECK (status IN ('draft', 'active', 'retired')),
  CONSTRAINT course_refresher CHECK (refresher_months IS NULL OR refresher_months BETWEEN 1 AND 120),
  CONSTRAINT course_provider_len CHECK (provider IS NULL OR char_length(provider) <= 200)
);

CREATE INDEX course_tenant_status_idx ON course (tenant_id, status);
CREATE INDEX course_tenant_category_idx ON course (tenant_id, category);

CREATE TABLE course_package (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  course_id uuid NOT NULL REFERENCES course (id) ON DELETE CASCADE,
  scorm_version text NOT NULL,
  manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  s3_prefix text NOT NULL,
  validated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_package_scorm_version CHECK (scorm_version IN ('1.2', '2004')),
  CONSTRAINT course_package_s3_prefix_len CHECK (char_length(s3_prefix) BETWEEN 1 AND 500)
);

CREATE INDEX course_package_tenant_course_idx ON course_package (tenant_id, course_id);

CREATE TABLE course_assignment (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  course_id uuid NOT NULL REFERENCES course (id),
  assignee_type text NOT NULL,
  assignee_user_id uuid REFERENCES app_user (id),
  assignee_role text,
  assignee_home_id uuid REFERENCES home (id),
  due_at timestamptz,
  assigned_by uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_assignment_type CHECK (assignee_type IN ('user', 'role', 'home')),
  CONSTRAINT course_assignment_target CHECK (
    (assignee_type = 'user' AND assignee_user_id IS NOT NULL AND assignee_role IS NULL AND assignee_home_id IS NULL)
    OR (assignee_type = 'role' AND assignee_role IS NOT NULL AND assignee_user_id IS NULL AND assignee_home_id IS NULL)
    OR (assignee_type = 'home' AND assignee_home_id IS NOT NULL AND assignee_user_id IS NULL AND assignee_role IS NULL)
  ),
  CONSTRAINT course_assignment_role CHECK (
    assignee_role IS NULL OR assignee_role IN (
      'residential_support_worker',
      'shift_lead',
      'registered_manager',
      'responsible_individual',
      'tenant_admin'
    )
  ),
  CONSTRAINT course_assignment_reason_len CHECK (reason IS NULL OR char_length(reason) <= 2000)
);

CREATE INDEX course_assignment_tenant_course_idx ON course_assignment (tenant_id, course_id);
CREATE INDEX course_assignment_tenant_user_idx ON course_assignment (tenant_id, assignee_user_id)
  WHERE assignee_user_id IS NOT NULL;
CREATE INDEX course_assignment_tenant_home_idx ON course_assignment (tenant_id, assignee_home_id)
  WHERE assignee_home_id IS NOT NULL;
CREATE INDEX course_assignment_tenant_due_idx ON course_assignment (tenant_id, due_at);

CREATE TABLE course_attempt (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  assignment_id uuid NOT NULL REFERENCES course_assignment (id),
  package_id uuid NOT NULL REFERENCES course_package (id),
  user_id uuid NOT NULL REFERENCES app_user (id),
  cmi_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  completion_status text NOT NULL DEFAULT 'not_attempted',
  success_status text NOT NULL DEFAULT 'unknown',
  score numeric(5, 2),
  total_time text,
  bookmark text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_attempt_completion CHECK (completion_status IN (
    'unknown',
    'completed',
    'incomplete',
    'not_attempted'
  )),
  CONSTRAINT course_attempt_success CHECK (success_status IN ('unknown', 'passed', 'failed')),
  CONSTRAINT course_attempt_score CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  CONSTRAINT course_attempt_bookmark_len CHECK (bookmark IS NULL OR char_length(bookmark) <= 2000),
  CONSTRAINT course_attempt_total_time_len CHECK (total_time IS NULL OR char_length(total_time) <= 64)
);

CREATE INDEX course_attempt_tenant_user_idx ON course_attempt (tenant_id, user_id, started_at DESC);
CREATE INDEX course_attempt_tenant_assignment_idx ON course_attempt (tenant_id, assignment_id);

CREATE TABLE certificate (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  attempt_id uuid NOT NULL REFERENCES course_attempt (id),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  file_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT certificate_attempt_unique UNIQUE (attempt_id),
  CONSTRAINT certificate_file_key_len CHECK (file_key IS NULL OR char_length(file_key) BETWEEN 1 AND 500),
  CONSTRAINT certificate_expiry CHECK (expires_at IS NULL OR expires_at > issued_at)
);

CREATE INDEX certificate_tenant_expires_idx ON certificate (tenant_id, expires_at);

CREATE TRIGGER course_set_updated_at BEFORE UPDATE ON course
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER course_package_set_updated_at BEFORE UPDATE ON course_package
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER course_assignment_set_updated_at BEFORE UPDATE ON course_assignment
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER course_attempt_set_updated_at BEFORE UPDATE ON course_attempt
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER certificate_set_updated_at BEFORE UPDATE ON certificate
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

-- Who can manage the catalogue (upload packages, assign courses).
CREATE OR REPLACE FUNCTION inkfish_can_manage_learning()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_current_role() IN (
    'registered_manager',
    'responsible_individual',
    'tenant_admin'
  );
$$;

-- Visibility for a course assignment target.
CREATE OR REPLACE FUNCTION inkfish_can_see_course_assignment(
  target_tenant uuid,
  assignee_type text,
  assignee_user_id uuid,
  assignee_role text,
  assignee_home_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    target_tenant = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        assignee_type = 'user'
        AND assignee_user_id = inkfish_current_user_id()
      )
      OR (
        assignee_type = 'role'
        AND assignee_role = inkfish_current_role()
      )
      OR (
        assignee_type = 'home'
        AND inkfish_home_in_scope(assignee_home_id)
      )
      OR (
        inkfish_can_manage_learning()
        AND (
          (assignee_type = 'user' AND inkfish_shares_home(assignee_user_id))
          OR (assignee_type = 'home' AND inkfish_home_in_scope(assignee_home_id))
          OR assignee_type = 'role'
        )
      )
    );
$$;

CREATE OR REPLACE FUNCTION inkfish_can_see_course_attempt(
  target_tenant uuid,
  learner_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    target_tenant = inkfish_current_tenant_id()
    AND (
      learner_id = inkfish_current_user_id()
      OR inkfish_tenant_wide()
      OR (
        inkfish_can_manage_learning()
        AND inkfish_shares_home(learner_id)
      )
    );
$$;

GRANT EXECUTE ON FUNCTION inkfish_can_manage_learning() TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_can_see_course_assignment(uuid, text, uuid, text, uuid) TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_can_see_course_attempt(uuid, uuid) TO inkfish_app;

ALTER TABLE course ENABLE ROW LEVEL SECURITY;
ALTER TABLE course FORCE ROW LEVEL SECURITY;
ALTER TABLE course_package ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_package FORCE ROW LEVEL SECURITY;
ALTER TABLE course_assignment ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_assignment FORCE ROW LEVEL SECURITY;
ALTER TABLE course_attempt ENABLE ROW LEVEL SECURITY;
ALTER TABLE course_attempt FORCE ROW LEVEL SECURITY;
ALTER TABLE certificate ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificate FORCE ROW LEVEL SECURITY;

CREATE POLICY course_isolation ON course
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'residential_support_worker',
      'shift_lead',
      'registered_manager',
      'responsible_individual',
      'tenant_admin'
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
  );

CREATE POLICY course_package_isolation ON course_package
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM course AS c
      WHERE c.id = course_id
        AND c.tenant_id = tenant_id
    )
    AND inkfish_current_role() IN (
      'residential_support_worker',
      'shift_lead',
      'registered_manager',
      'responsible_individual',
      'tenant_admin'
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
    AND EXISTS (
      SELECT 1 FROM course AS c
      WHERE c.id = course_id
        AND c.tenant_id = tenant_id
    )
  );

CREATE POLICY course_assignment_isolation ON course_assignment
  USING (
    inkfish_can_see_course_assignment(
      tenant_id,
      assignee_type,
      assignee_user_id,
      assignee_role,
      assignee_home_id
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
    AND EXISTS (
      SELECT 1 FROM course AS c
      WHERE c.id = course_id
        AND c.tenant_id = tenant_id
    )
    AND (
      assignee_type <> 'home'
      OR inkfish_home_in_scope(assignee_home_id)
      OR inkfish_tenant_wide()
    )
    AND (
      assignee_type <> 'user'
      OR inkfish_shares_home(assignee_user_id)
      OR inkfish_tenant_wide()
    )
  );

CREATE POLICY course_attempt_isolation ON course_attempt
  USING (inkfish_can_see_course_attempt(tenant_id, user_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      user_id = inkfish_current_user_id()
      OR inkfish_can_manage_learning()
    )
    AND inkfish_can_see_course_attempt(tenant_id, user_id)
    AND EXISTS (
      SELECT 1 FROM course_assignment AS a
      WHERE a.id = assignment_id
        AND a.tenant_id = tenant_id
    )
    AND EXISTS (
      SELECT 1 FROM course_package AS p
      WHERE p.id = package_id
        AND p.tenant_id = tenant_id
    )
  );

CREATE POLICY certificate_isolation ON certificate
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM course_attempt AS a
      WHERE a.id = attempt_id
        AND inkfish_can_see_course_attempt(a.tenant_id, a.user_id)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_can_manage_learning()
      OR EXISTS (
        SELECT 1 FROM course_attempt AS a
        WHERE a.id = attempt_id
          AND a.user_id = inkfish_current_user_id()
      )
    )
    AND EXISTS (
      SELECT 1 FROM course_attempt AS a
      WHERE a.id = attempt_id
        AND a.tenant_id = tenant_id
        AND inkfish_can_see_course_attempt(a.tenant_id, a.user_id)
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE course TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE course_package TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE course_assignment TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE course_attempt TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE certificate TO inkfish_app;
