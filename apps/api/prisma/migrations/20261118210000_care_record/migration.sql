-- T-021. FR-REC-1, FR-REC-3, FR-REC-8. DECISION-10.
-- Care records, versions and Quality Standard tags. Signed rows are immutable
-- at the database: amendments insert a new record_version and bump current_version.

CREATE TABLE care_record (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  child_id uuid NOT NULL REFERENCES child (id),
  home_id uuid NOT NULL REFERENCES home (id),
  author_id uuid NOT NULL,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  occurred_at timestamptz NOT NULL,
  signed_at timestamptz,
  signed_by uuid,
  current_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT care_record_type CHECK (type IN (
    'daily_log',
    'incident',
    'physical_intervention',
    'missing_episode',
    'medication_event',
    'key_work',
    'education',
    'health',
    'complaint',
    'handover',
    'voice_of_child',
    'family_time'
  )),
  CONSTRAINT care_record_status CHECK (status IN ('draft', 'submitted', 'signed')),
  CONSTRAINT care_record_version CHECK (current_version >= 0),
  CONSTRAINT care_record_signed_fields CHECK (
    (status = 'signed' AND signed_at IS NOT NULL AND signed_by IS NOT NULL AND current_version >= 1)
    OR (status <> 'signed' AND signed_at IS NULL AND signed_by IS NULL)
  )
);

CREATE INDEX care_record_tenant_child_idx ON care_record (tenant_id, child_id, occurred_at DESC);
CREATE INDEX care_record_tenant_home_idx ON care_record (tenant_id, home_id, occurred_at DESC);
CREATE INDEX care_record_tenant_type_idx ON care_record (tenant_id, type, occurred_at DESC);

CREATE TABLE record_version (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  record_id uuid NOT NULL REFERENCES care_record (id),
  version integer NOT NULL,
  body jsonb NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT record_version_number CHECK (version >= 1),
  CONSTRAINT record_version_unique UNIQUE (tenant_id, record_id, version),
  CONSTRAINT record_version_reason CHECK (
    version = 1 OR (reason IS NOT NULL AND length(trim(reason)) > 0)
  )
);

CREATE INDEX record_version_record_idx ON record_version (tenant_id, record_id, version);

CREATE TABLE record_standard (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  record_id uuid NOT NULL REFERENCES care_record (id),
  standard_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT record_standard_code CHECK (standard_code ~ '^QS[1-9]$'),
  CONSTRAINT record_standard_unique UNIQUE (tenant_id, record_id, standard_code)
);

CREATE INDEX record_standard_record_idx ON record_standard (tenant_id, record_id);

CREATE TRIGGER care_record_set_updated_at BEFORE UPDATE ON care_record
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

-- Signed care records cannot be deleted. Updates after sign may only bump the version.
CREATE OR REPLACE FUNCTION inkfish_guard_care_record()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (
      SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolsuper
    ) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'care_record cannot be deleted' USING ERRCODE = '42501';
  END IF;

  IF OLD.status = 'signed' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
      OR NEW.child_id IS DISTINCT FROM OLD.child_id
      OR NEW.home_id IS DISTINCT FROM OLD.home_id
      OR NEW.author_id IS DISTINCT FROM OLD.author_id
      OR NEW.type IS DISTINCT FROM OLD.type
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.occurred_at IS DISTINCT FROM OLD.occurred_at
      OR NEW.signed_at IS DISTINCT FROM OLD.signed_at
      OR NEW.signed_by IS DISTINCT FROM OLD.signed_by
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
    THEN
      RAISE EXCEPTION 'signed care_record is immutable' USING ERRCODE = '42501';
    END IF;
    IF NEW.current_version < OLD.current_version THEN
      RAISE EXCEPTION 'care_record version cannot move backwards' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER care_record_immutable
  BEFORE UPDATE OR DELETE ON care_record
  FOR EACH ROW
  EXECUTE FUNCTION inkfish_guard_care_record();

-- Versions are append-only.
CREATE OR REPLACE FUNCTION inkfish_guard_record_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolsuper
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'record_version is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER record_version_append_only
  BEFORE UPDATE OR DELETE ON record_version
  FOR EACH ROW
  EXECUTE FUNCTION inkfish_guard_record_version();

-- Tags freeze when the parent record is signed.
CREATE OR REPLACE FUNCTION inkfish_guard_record_standard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  parent_status text;
  target_record uuid;
BEGIN
  target_record := COALESCE(NEW.record_id, OLD.record_id);
  SELECT status INTO parent_status FROM care_record WHERE id = target_record;
  IF parent_status = 'signed' THEN
    IF TG_OP = 'DELETE' AND EXISTS (
      SELECT 1 FROM pg_roles WHERE rolname = current_user AND rolsuper
    ) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'record_standard is frozen after sign-off' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'record_standard cannot be updated' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER record_standard_frozen
  BEFORE INSERT OR UPDATE OR DELETE ON record_standard
  FOR EACH ROW
  EXECUTE FUNCTION inkfish_guard_record_standard();

REVOKE ALL ON FUNCTION inkfish_guard_care_record() FROM PUBLIC;
REVOKE ALL ON FUNCTION inkfish_guard_record_version() FROM PUBLIC;
REVOKE ALL ON FUNCTION inkfish_guard_record_standard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_guard_care_record() TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_guard_record_version() TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_guard_record_standard() TO inkfish_app;

ALTER TABLE care_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_record FORCE ROW LEVEL SECURITY;
ALTER TABLE record_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE record_version FORCE ROW LEVEL SECURITY;
ALTER TABLE record_standard ENABLE ROW LEVEL SECURITY;
ALTER TABLE record_standard FORCE ROW LEVEL SECURITY;

CREATE POLICY care_record_isolation ON care_record
  USING (inkfish_can_see_child(child_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_see_child(child_id)
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager'
        )
        AND inkfish_home_in_scope(home_id)
      )
    )
  );

CREATE POLICY record_version_isolation ON record_version
  USING (
    EXISTS (
      SELECT 1 FROM care_record AS r
      WHERE r.id = record_id AND inkfish_can_see_child(r.child_id)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM care_record AS r
      WHERE r.id = record_id
        AND r.tenant_id = inkfish_current_tenant_id()
        AND inkfish_can_see_child(r.child_id)
    )
  );

CREATE POLICY record_standard_isolation ON record_standard
  USING (
    EXISTS (
      SELECT 1 FROM care_record AS r
      WHERE r.id = record_id AND inkfish_can_see_child(r.child_id)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND EXISTS (
      SELECT 1 FROM care_record AS r
      WHERE r.id = record_id
        AND r.tenant_id = inkfish_current_tenant_id()
        AND inkfish_can_see_child(r.child_id)
        AND r.status <> 'signed'
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE care_record TO inkfish_app;
GRANT SELECT, INSERT ON TABLE record_version, record_standard TO inkfish_app;
REVOKE UPDATE, DELETE ON TABLE record_version FROM inkfish_app;
REVOKE UPDATE, DELETE ON TABLE record_standard FROM inkfish_app;
REVOKE DELETE ON TABLE care_record FROM inkfish_app;
-- Draft tags may be removed before sign-off.
GRANT DELETE ON TABLE record_standard TO inkfish_app;
