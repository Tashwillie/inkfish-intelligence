-- T-032. FR-REC-7 / U3. DECISION-22.
-- Minimal staff tasks ahead of the full workforce schema (T-040).

CREATE TABLE staff_task (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  owner_user_id uuid NOT NULL,
  child_id uuid REFERENCES child (id),
  title text NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  priority text NOT NULL DEFAULT 'medium',
  status text NOT NULL DEFAULT 'open',
  due_at timestamptz,
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_task_priority CHECK (priority IN ('high', 'medium', 'low')),
  CONSTRAINT staff_task_status CHECK (status IN ('open', 'in_progress', 'done', 'cancelled')),
  CONSTRAINT staff_task_title_len CHECK (char_length(title) BETWEEN 1 AND 500)
);

CREATE INDEX staff_task_tenant_owner_idx ON staff_task (tenant_id, owner_user_id, status, due_at);
CREATE INDEX staff_task_tenant_home_idx ON staff_task (tenant_id, home_id, status);

CREATE TRIGGER staff_task_set_updated_at BEFORE UPDATE ON staff_task
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE staff_task ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_task FORCE ROW LEVEL SECURITY;

CREATE POLICY staff_task_isolation ON staff_task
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
    AND (child_id IS NULL OR inkfish_can_see_child(child_id))
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE staff_task TO inkfish_app;
