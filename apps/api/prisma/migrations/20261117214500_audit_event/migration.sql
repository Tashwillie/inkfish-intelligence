-- T-015. FR-AUD-1.
-- Audit events store identifiers only. They do not store record text, names or notes.
-- The application role can insert and select. It cannot update or delete.

CREATE TABLE audit_event (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  actor_id uuid NOT NULL,
  actor_type text NOT NULL,
  client_id text,
  action text NOT NULL,
  object_type text NOT NULL,
  object_id uuid NOT NULL,
  home_id uuid,
  authority_id uuid,
  ip inet,
  at timestamptz NOT NULL DEFAULT now(),
  request_id text,
  CONSTRAINT audit_event_actor_type_check
    CHECK (actor_type IN ('user', 'api', 'mcp', 'system')),
  CONSTRAINT audit_event_action_check
    CHECK (action IN ('read', 'write')),
  CONSTRAINT audit_event_object_type_check
    CHECK (object_type ~ '^[a-z][a-z0-9_]{0,40}$'),
  CONSTRAINT audit_event_client_id_check
    CHECK (client_id IS NULL OR client_id ~ '^[A-Za-z0-9._:-]{1,80}$'),
  CONSTRAINT audit_event_request_id_check
    CHECK (request_id IS NULL OR request_id ~ '^[A-Za-z0-9._:-]{1,80}$')
);

CREATE INDEX audit_event_tenant_at_idx ON audit_event (tenant_id, at);
CREATE INDEX audit_event_object_idx ON audit_event (tenant_id, object_type, object_id);

CREATE FUNCTION inkfish_reject_audit_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (
    SELECT 1
    FROM pg_roles
    WHERE rolname = current_user
      AND rolsuper
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'audit_event is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER audit_event_append_only
  BEFORE UPDATE OR DELETE ON audit_event
  FOR EACH ROW
  EXECUTE FUNCTION inkfish_reject_audit_change();

REVOKE ALL ON FUNCTION inkfish_reject_audit_change() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_reject_audit_change() TO inkfish_app;

ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_event FORCE ROW LEVEL SECURITY;

CREATE POLICY audit_event_select ON audit_event
  FOR SELECT
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        inkfish_current_role() = 'registered_manager'
        AND home_id IS NOT NULL
        AND inkfish_home_in_scope(home_id)
      )
    )
  );

CREATE POLICY audit_event_insert ON audit_event
  FOR INSERT
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND actor_id = inkfish_current_user_id()
    AND (
      authority_id IS NULL
      OR inkfish_tenant_wide()
      OR authority_id = inkfish_current_authority_id()
    )
    AND (
      inkfish_tenant_wide()
      OR (
        home_id IS NOT NULL
        AND inkfish_home_in_scope(home_id)
      )
      OR (
        inkfish_current_role() = 'commissioner'
        AND home_id IS NULL
        AND authority_id = inkfish_current_authority_id()
      )
    )
  );

-- Default privileges grant update and delete. Take them back.
REVOKE UPDATE, DELETE ON TABLE audit_event FROM inkfish_app;
GRANT SELECT, INSERT ON TABLE audit_event TO inkfish_app;
