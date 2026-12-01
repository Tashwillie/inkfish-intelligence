-- T-010. FR-ACC-1. DECISION-1.
-- Organisation tables and row-level security. The application role cannot bypass these policies.
-- Group and Cluster are release 2 and are not created here.

CREATE ROLE inkfish_rls NOLOGIN BYPASSRLS;

CREATE OR REPLACE FUNCTION inkfish_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION inkfish_setting(name text)
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting(name, true), '')
$$;

CREATE OR REPLACE FUNCTION inkfish_current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_setting('app.tenant_id')::uuid
$$;

CREATE OR REPLACE FUNCTION inkfish_current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_setting('app.user_id')::uuid
$$;

CREATE OR REPLACE FUNCTION inkfish_current_authority_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_setting('app.authority_id')::uuid
$$;

CREATE OR REPLACE FUNCTION inkfish_current_role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_setting('app.role')
$$;

CREATE OR REPLACE FUNCTION inkfish_tenant_wide()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT inkfish_current_role() IN ('responsible_individual', 'tenant_admin')
$$;

CREATE OR REPLACE FUNCTION inkfish_home_in_scope(target_home uuid)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN inkfish_tenant_wide() THEN true
    WHEN inkfish_current_role() IN (
      'residential_support_worker',
      'shift_lead',
      'registered_manager'
    ) THEN target_home::text = ANY(string_to_array(COALESCE(inkfish_setting('app.home_ids'), ''), ','))
    ELSE false
  END
$$;

CREATE TABLE tenant (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  plan text NOT NULL,
  region text NOT NULL DEFAULT 'eu-west-2',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  kms_key_arn text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_matches_id CHECK (tenant_id = id),
  CONSTRAINT tenant_region_uk CHECK (region = 'eu-west-2')
);

CREATE TABLE app_user (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  email text NOT NULL,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'invited',
  idp_subject text,
  mfa_enrolled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_user_status CHECK (status IN ('invited', 'active', 'disabled')),
  CONSTRAINT app_user_email_per_tenant UNIQUE (tenant_id, email)
);

CREATE INDEX app_user_tenant_idx ON app_user (tenant_id);

CREATE TABLE home (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  name text NOT NULL,
  ofsted_urn text,
  capacity integer NOT NULL,
  rm_user_id uuid REFERENCES app_user (id) ON DELETE SET NULL,
  statement_of_purpose_doc text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT home_capacity CHECK (capacity BETWEEN 1 AND 2)
);

CREATE INDEX home_tenant_idx ON home (tenant_id);

CREATE TABLE authority (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  name text NOT NULL,
  la_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT authority_code_per_tenant UNIQUE (tenant_id, la_code),
  CONSTRAINT authority_tenant_id_unique UNIQUE (tenant_id, id)
);

CREATE INDEX authority_tenant_idx ON authority (tenant_id);

CREATE TABLE role_assignment (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  user_id uuid NOT NULL REFERENCES app_user (id),
  role text NOT NULL,
  scope_type text NOT NULL,
  scope_id uuid NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT role_assignment_role CHECK (role IN (
    'residential_support_worker',
    'shift_lead',
    'registered_manager',
    'responsible_individual',
    'commissioner',
    'tenant_admin'
  )),
  CONSTRAINT role_assignment_scope CHECK (scope_type IN ('tenant', 'home', 'authority')),
  CONSTRAINT role_assignment_dates CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE INDEX role_assignment_user_idx ON role_assignment (tenant_id, user_id);
CREATE INDEX role_assignment_scope_idx ON role_assignment (tenant_id, scope_type, scope_id);

-- Reads role assignments as the bypass role so the policy does not recurse.
-- A person is visible only when both share a home inside the session tenant.
CREATE OR REPLACE FUNCTION inkfish_shares_home(target_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM role_assignment AS mine
    JOIN role_assignment AS theirs
      ON theirs.tenant_id = mine.tenant_id
     AND theirs.scope_type = 'home'
     AND mine.scope_type = 'home'
     AND theirs.scope_id = mine.scope_id
    WHERE mine.tenant_id = inkfish_current_tenant_id()
      AND mine.user_id = inkfish_current_user_id()
      AND theirs.user_id = target_user
      AND inkfish_current_role() IN (
        'residential_support_worker',
        'shift_lead',
        'registered_manager'
      )
  )
$$;

CREATE TABLE data_sharing_agreement (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  authority_id uuid NOT NULL,
  signed_at timestamptz,
  expires_at timestamptz,
  document text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT data_sharing_agreement_authority_fk
    FOREIGN KEY (tenant_id, authority_id) REFERENCES authority (tenant_id, id)
);

CREATE INDEX data_sharing_agreement_authority_idx ON data_sharing_agreement (tenant_id, authority_id);

CREATE TRIGGER tenant_set_updated_at BEFORE UPDATE ON tenant
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER app_user_set_updated_at BEFORE UPDATE ON app_user
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER home_set_updated_at BEFORE UPDATE ON home
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER authority_set_updated_at BEFORE UPDATE ON authority
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER role_assignment_set_updated_at BEFORE UPDATE ON role_assignment
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER data_sharing_agreement_set_updated_at BEFORE UPDATE ON data_sharing_agreement
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER FUNCTION inkfish_shares_home(uuid) OWNER TO inkfish_rls;

REVOKE ALL ON FUNCTION inkfish_shares_home(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_shares_home(uuid) TO inkfish_app;
GRANT EXECUTE ON FUNCTION inkfish_set_updated_at() TO inkfish_app;

ALTER TABLE tenant ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant FORCE ROW LEVEL SECURITY;
ALTER TABLE app_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_user FORCE ROW LEVEL SECURITY;
ALTER TABLE home ENABLE ROW LEVEL SECURITY;
ALTER TABLE home FORCE ROW LEVEL SECURITY;
ALTER TABLE authority ENABLE ROW LEVEL SECURITY;
ALTER TABLE authority FORCE ROW LEVEL SECURITY;
ALTER TABLE role_assignment ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_assignment FORCE ROW LEVEL SECURITY;
ALTER TABLE data_sharing_agreement ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sharing_agreement FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON tenant
  USING (id = inkfish_current_tenant_id())
  WITH CHECK (id = inkfish_current_tenant_id());

CREATE POLICY app_user_isolation ON app_user
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR id = inkfish_current_user_id()
      OR inkfish_shares_home(id)
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR id = inkfish_current_user_id()
      OR inkfish_shares_home(id)
    )
  );

CREATE POLICY home_isolation ON home
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_home_in_scope(id)
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_home_in_scope(id)
  );

CREATE POLICY authority_isolation ON authority
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (inkfish_current_role() = 'commissioner' AND id = inkfish_current_authority_id())
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (inkfish_current_role() = 'commissioner' AND id = inkfish_current_authority_id())
    )
  );

CREATE POLICY role_assignment_isolation ON role_assignment
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR user_id = inkfish_current_user_id()
      OR (scope_type = 'home' AND inkfish_home_in_scope(scope_id))
      OR (
        scope_type = 'authority'
        AND inkfish_current_role() = 'commissioner'
        AND scope_id = inkfish_current_authority_id()
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR user_id = inkfish_current_user_id()
      OR (scope_type = 'home' AND inkfish_home_in_scope(scope_id))
      OR (
        scope_type = 'authority'
        AND inkfish_current_role() = 'commissioner'
        AND scope_id = inkfish_current_authority_id()
      )
    )
  );

CREATE POLICY data_sharing_agreement_isolation ON data_sharing_agreement
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        inkfish_current_role() = 'commissioner'
        AND authority_id = inkfish_current_authority_id()
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR (
        inkfish_current_role() = 'commissioner'
        AND authority_id = inkfish_current_authority_id()
      )
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  tenant,
  app_user,
  home,
  authority,
  role_assignment,
  data_sharing_agreement
TO inkfish_app;

REVOKE ALL ON TABLE _prisma_migrations FROM inkfish_app;
