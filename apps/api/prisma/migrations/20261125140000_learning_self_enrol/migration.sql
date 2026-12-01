-- T-052. FR-LMS-2. Allow a learner to self-enrol on a course (user assignment to self)
-- so they can start an attempt before role/home assignments land in T-053.

DROP POLICY IF EXISTS course_assignment_isolation ON course_assignment;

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
    AND EXISTS (
      SELECT 1 FROM course AS c
      WHERE c.id = course_id
        AND c.tenant_id = tenant_id
    )
    AND (
      (
        inkfish_can_manage_learning()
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
      )
      OR (
        assignee_type = 'user'
        AND assignee_user_id = inkfish_current_user_id()
        AND inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager',
          'responsible_individual'
        )
      )
    )
  );
