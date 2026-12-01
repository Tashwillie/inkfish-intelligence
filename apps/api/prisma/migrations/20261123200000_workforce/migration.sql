-- T-040. FR-WF-1. Workforce schema.
-- DECISION-11: DBS issue date and update-service status only (no certificate number).
-- DECISION-22: staff_task remains the Task table.
-- DECISION-25: staff_member.home_ids uuid[] for multi-home; RLS via unnest + home scope.

CREATE TABLE staff_member (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  user_id uuid NOT NULL REFERENCES app_user (id),
  role text NOT NULL,
  home_ids uuid[] NOT NULL,
  start_date date NOT NULL,
  leave_date date,
  dbs_issue_date date,
  dbs_update_service boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_member_role CHECK (role IN (
    'residential_support_worker',
    'shift_lead',
    'registered_manager',
    'responsible_individual'
  )),
  CONSTRAINT staff_member_homes_nonempty CHECK (cardinality(home_ids) >= 1),
  CONSTRAINT staff_member_dates CHECK (leave_date IS NULL OR leave_date >= start_date),
  CONSTRAINT staff_member_user_per_tenant UNIQUE (tenant_id, user_id)
);

CREATE INDEX staff_member_tenant_idx ON staff_member (tenant_id);
CREATE INDEX staff_member_tenant_homes_idx ON staff_member USING GIN (home_ids);

CREATE TABLE qualification (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  staff_id uuid NOT NULL REFERENCES staff_member (id) ON DELETE CASCADE,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'required',
  due_by date,
  achieved_at date,
  evidence_file text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qualification_type CHECK (type IN ('L3', 'L5', 'other')),
  CONSTRAINT qualification_status CHECK (status IN (
    'required',
    'in_progress',
    'achieved',
    'overdue',
    'exempt'
  )),
  CONSTRAINT qualification_achieved CHECK (status <> 'achieved' OR achieved_at IS NOT NULL)
);

CREATE INDEX qualification_tenant_staff_idx ON qualification (tenant_id, staff_id);
CREATE INDEX qualification_tenant_due_idx ON qualification (tenant_id, due_by);

CREATE TABLE supervision (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  staff_id uuid NOT NULL REFERENCES staff_member (id) ON DELETE CASCADE,
  supervisor_id uuid NOT NULL REFERENCES staff_member (id),
  held_at timestamptz,
  next_due date NOT NULL,
  notes_enc bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT supervision_not_self CHECK (staff_id <> supervisor_id)
);

CREATE INDEX supervision_tenant_staff_idx ON supervision (tenant_id, staff_id);
CREATE INDEX supervision_tenant_due_idx ON supervision (tenant_id, next_due);

CREATE TABLE staff_shift (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  staff_id uuid NOT NULL REFERENCES staff_member (id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_shift_source CHECK (source IN ('csv', 'integration', 'manual')),
  CONSTRAINT staff_shift_window CHECK (ends_at > starts_at)
);

CREATE INDEX staff_shift_tenant_home_idx ON staff_shift (tenant_id, home_id, starts_at);
CREATE INDEX staff_shift_tenant_staff_idx ON staff_shift (tenant_id, staff_id, starts_at);

CREATE TABLE leave_request (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  staff_id uuid NOT NULL REFERENCES staff_member (id) ON DELETE CASCADE,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status text NOT NULL DEFAULT 'submitted',
  reason text,
  decided_at timestamptz,
  decided_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_request_status CHECK (status IN (
    'draft',
    'submitted',
    'approved',
    'rejected',
    'cancelled'
  )),
  CONSTRAINT leave_request_window CHECK (ends_on >= starts_on),
  CONSTRAINT leave_request_reason_len CHECK (reason IS NULL OR char_length(reason) <= 2000)
);

CREATE INDEX leave_request_tenant_staff_idx ON leave_request (tenant_id, staff_id, status);
CREATE INDEX leave_request_tenant_dates_idx ON leave_request (tenant_id, starts_on, ends_on);

CREATE TRIGGER staff_member_set_updated_at BEFORE UPDATE ON staff_member
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER qualification_set_updated_at BEFORE UPDATE ON qualification
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER supervision_set_updated_at BEFORE UPDATE ON supervision
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER staff_shift_set_updated_at BEFORE UPDATE ON staff_shift
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER leave_request_set_updated_at BEFORE UPDATE ON leave_request
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

-- Shared predicate: can the session see this staff member?
CREATE OR REPLACE FUNCTION inkfish_can_see_staff_member(
  target_tenant uuid,
  target_user uuid,
  target_homes uuid[]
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
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager'
        )
        AND EXISTS (
          SELECT 1
          FROM unnest(target_homes) AS home_id
          WHERE inkfish_home_in_scope(home_id)
        )
      )
      OR (
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager',
          'responsible_individual'
        )
        AND target_user = inkfish_current_user_id()
      )
    );
$$;

GRANT EXECUTE ON FUNCTION inkfish_can_see_staff_member(uuid, uuid, uuid[]) TO inkfish_app;

ALTER TABLE staff_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_member FORCE ROW LEVEL SECURITY;
ALTER TABLE qualification ENABLE ROW LEVEL SECURITY;
ALTER TABLE qualification FORCE ROW LEVEL SECURITY;
ALTER TABLE supervision ENABLE ROW LEVEL SECURITY;
ALTER TABLE supervision FORCE ROW LEVEL SECURITY;
ALTER TABLE staff_shift ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_shift FORCE ROW LEVEL SECURITY;
ALTER TABLE leave_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_request FORCE ROW LEVEL SECURITY;

CREATE POLICY staff_member_isolation ON staff_member
  USING (inkfish_can_see_staff_member(tenant_id, user_id, home_ids))
  WITH CHECK (inkfish_can_see_staff_member(tenant_id, user_id, home_ids));

CREATE POLICY qualification_isolation ON qualification
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  );

CREATE POLICY supervision_isolation ON supervision
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = supervisor_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  );

CREATE POLICY staff_shift_isolation ON staff_shift
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager'
        )
        AND inkfish_home_in_scope(home_id)
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager'
        )
        AND inkfish_home_in_scope(home_id)
      )
    )
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  );

CREATE POLICY leave_request_isolation ON leave_request
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM staff_member AS sm
      WHERE sm.id = staff_id
        AND inkfish_can_see_staff_member(sm.tenant_id, sm.user_id, sm.home_ids)
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE staff_member TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qualification TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE supervision TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE staff_shift TO inkfish_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE leave_request TO inkfish_app;
