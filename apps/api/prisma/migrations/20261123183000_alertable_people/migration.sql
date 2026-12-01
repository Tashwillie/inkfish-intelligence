-- T-031. FR-REC-9.
-- Home-scoped leads must be able to name the RI (and other leads) for safeguarding
-- flags without opening a shared inbox. Row-level security on app_user only shows
-- people who share a home, so the RI is invisible. This function runs as the RLS
-- bypass role and still checks the caller is a lead in the current tenant.

CREATE OR REPLACE FUNCTION inkfish_alertable_people()
RETURNS TABLE (id uuid, name text, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT DISTINCT ON (u.id)
    u.id,
    u.name,
    ra.role
  FROM app_user AS u
  JOIN role_assignment AS ra
    ON ra.user_id = u.id
   AND ra.tenant_id = u.tenant_id
   AND (ra.valid_to IS NULL OR ra.valid_to > now())
  WHERE u.tenant_id = inkfish_current_tenant_id()
    AND u.status = 'active'
    AND inkfish_current_role() IN (
      'shift_lead',
      'registered_manager',
      'responsible_individual'
    )
    AND ra.role IN (
      'shift_lead',
      'registered_manager',
      'responsible_individual'
    )
  ORDER BY u.id, ra.role;
$$;

ALTER FUNCTION inkfish_alertable_people() OWNER TO inkfish_rls;

GRANT SELECT ON TABLE app_user, role_assignment TO inkfish_rls;

REVOKE ALL ON FUNCTION inkfish_alertable_people() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_alertable_people() TO inkfish_app;
