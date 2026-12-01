-- T-040. Replace composite staff_member RLS helper with scalar args to avoid policy hangs.

DROP POLICY IF EXISTS staff_member_isolation ON staff_member;
DROP POLICY IF EXISTS qualification_isolation ON qualification;
DROP POLICY IF EXISTS supervision_isolation ON supervision;
DROP POLICY IF EXISTS staff_shift_isolation ON staff_shift;
DROP POLICY IF EXISTS leave_request_isolation ON leave_request;

DROP FUNCTION IF EXISTS inkfish_can_see_staff_member(staff_member);
DROP FUNCTION IF EXISTS inkfish_can_see_staff_member(uuid, uuid, uuid[]);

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
