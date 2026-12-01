-- T-053. FR-LMS-4. Reminder log for due/overdue course assignments.
-- Email rows are queued until SES lands (DECISION-15 / T-094).

ALTER TABLE course_assignment
  ADD COLUMN IF NOT EXISTS last_reminded_at timestamptz;

CREATE TABLE learning_reminder (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  assignment_id uuid NOT NULL REFERENCES course_assignment (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES app_user (id),
  channel text NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_reminder_channel CHECK (channel IN ('in_app', 'email')),
  CONSTRAINT learning_reminder_kind CHECK (kind IN ('assigned', 'due_soon', 'overdue'))
);

CREATE INDEX learning_reminder_tenant_assignment_idx
  ON learning_reminder (tenant_id, assignment_id, created_at DESC);
CREATE INDEX learning_reminder_tenant_user_idx
  ON learning_reminder (tenant_id, user_id, created_at DESC);

ALTER TABLE learning_reminder ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_reminder FORCE ROW LEVEL SECURITY;

CREATE POLICY learning_reminder_isolation ON learning_reminder
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      user_id = inkfish_current_user_id()
      OR inkfish_tenant_wide()
      OR (
        inkfish_can_manage_learning()
        AND inkfish_shares_home(user_id)
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
    AND EXISTS (
      SELECT 1 FROM course_assignment AS a
      WHERE a.id = assignment_id
        AND a.tenant_id = tenant_id
    )
  );

GRANT SELECT, INSERT ON TABLE learning_reminder TO inkfish_app;
