-- T-020. FR-CHD-1, FR-CHD-3. DECISION-7.
-- Child, placement, plan and relationship. Identifiers are encrypted in the
-- application. Row-level security follows home scope, tenant-wide RI access,
-- or a commissioner placement with a signed data sharing agreement.
-- Tenant admin cannot see child rows.

CREATE TABLE tenant_data_key (
  tenant_id uuid PRIMARY KEY REFERENCES tenant (id),
  key_version integer NOT NULL DEFAULT 1,
  wrapped_data_key bytea NOT NULL,
  wrapped_blind_key bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_data_key_version CHECK (key_version >= 1)
);

CREATE TABLE child (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  pseudonymous_id text NOT NULL,
  legal_name_enc bytea NOT NULL,
  legal_name_blind bytea NOT NULL,
  preferred_name_enc bytea NOT NULL,
  preferred_name_blind bytea NOT NULL,
  dob_enc bytea NOT NULL,
  dob_blind bytea NOT NULL,
  legal_status text NOT NULL,
  admitted_at timestamptz NOT NULL,
  left_at timestamptz,
  legal_hold boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT child_legal_status CHECK (legal_status IN (
    'looked_after',
    'interim_care_order',
    'full_care_order',
    'section_20',
    'other'
  )),
  CONSTRAINT child_dates CHECK (left_at IS NULL OR left_at >= admitted_at),
  CONSTRAINT child_pseudonym_per_tenant UNIQUE (tenant_id, pseudonymous_id)
);

CREATE INDEX child_tenant_home_idx ON child (tenant_id, home_id);
CREATE INDEX child_legal_name_blind_idx ON child (tenant_id, legal_name_blind);
CREATE INDEX child_preferred_name_blind_idx ON child (tenant_id, preferred_name_blind);
CREATE INDEX child_dob_blind_idx ON child (tenant_id, dob_blind);

CREATE TABLE placement (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  child_id uuid NOT NULL REFERENCES child (id),
  authority_id uuid NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  fee_band text,
  social_worker_contact_enc bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_dates CHECK (ended_at IS NULL OR ended_at >= started_at),
  CONSTRAINT placement_authority_fk
    FOREIGN KEY (tenant_id, authority_id) REFERENCES authority (tenant_id, id)
);

CREATE INDEX placement_tenant_child_idx ON placement (tenant_id, child_id);
CREATE INDEX placement_tenant_authority_idx ON placement (tenant_id, authority_id);

CREATE TABLE plan (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  child_id uuid NOT NULL REFERENCES child (id),
  type text NOT NULL,
  version integer NOT NULL,
  review_due date,
  document text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT plan_type CHECK (type IN (
    'care',
    'placement',
    'risk',
    'behaviour_support',
    'missing_protocol'
  )),
  CONSTRAINT plan_version CHECK (version >= 1),
  CONSTRAINT plan_version_per_child UNIQUE (tenant_id, child_id, type, version)
);

CREATE INDEX plan_tenant_child_idx ON plan (tenant_id, child_id);

CREATE TABLE relationship (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  child_id uuid NOT NULL REFERENCES child (id),
  person_name_enc bytea NOT NULL,
  person_name_blind bytea NOT NULL,
  relationship text NOT NULL,
  contact_plan text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX relationship_tenant_child_idx ON relationship (tenant_id, child_id);
CREATE INDEX relationship_person_name_blind_idx ON relationship (tenant_id, person_name_blind);

CREATE TRIGGER tenant_data_key_set_updated_at BEFORE UPDATE ON tenant_data_key
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER child_set_updated_at BEFORE UPDATE ON child
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER placement_set_updated_at BEFORE UPDATE ON placement
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER plan_set_updated_at BEFORE UPDATE ON plan
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER relationship_set_updated_at BEFORE UPDATE ON relationship
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

-- Reads child and placement as the bypass role so policies do not recurse.
CREATE OR REPLACE FUNCTION inkfish_can_see_child(target_child uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM child AS c
    WHERE c.id = target_child
      AND c.tenant_id = inkfish_current_tenant_id()
      AND (
        (
          inkfish_current_role() IN (
            'residential_support_worker',
            'shift_lead',
            'registered_manager'
          )
          AND inkfish_home_in_scope(c.home_id)
        )
        OR inkfish_current_role() = 'responsible_individual'
        OR (
          inkfish_current_role() = 'commissioner'
          AND EXISTS (
            SELECT 1
            FROM placement AS p
            JOIN data_sharing_agreement AS dsa
              ON dsa.tenant_id = p.tenant_id
             AND dsa.authority_id = p.authority_id
             AND dsa.signed_at IS NOT NULL
             AND (dsa.expires_at IS NULL OR dsa.expires_at > now())
            WHERE p.child_id = c.id
              AND p.tenant_id = c.tenant_id
              AND p.authority_id = inkfish_current_authority_id()
              AND (p.ended_at IS NULL OR p.ended_at > now())
          )
        )
      )
  )
$$;

ALTER FUNCTION inkfish_can_see_child(uuid) OWNER TO inkfish_rls;
REVOKE ALL ON FUNCTION inkfish_can_see_child(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_can_see_child(uuid) TO inkfish_app;

GRANT SELECT ON TABLE child, placement, data_sharing_agreement TO inkfish_rls;

ALTER TABLE tenant_data_key ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_data_key FORCE ROW LEVEL SECURITY;
ALTER TABLE child ENABLE ROW LEVEL SECURITY;
ALTER TABLE child FORCE ROW LEVEL SECURITY;
ALTER TABLE placement ENABLE ROW LEVEL SECURITY;
ALTER TABLE placement FORCE ROW LEVEL SECURITY;
ALTER TABLE plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan FORCE ROW LEVEL SECURITY;
ALTER TABLE relationship ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationship FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_data_key_isolation ON tenant_data_key
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY child_isolation ON child
  USING (inkfish_can_see_child(id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      (
        inkfish_current_role() IN (
          'residential_support_worker',
          'shift_lead',
          'registered_manager'
        )
        AND inkfish_home_in_scope(home_id)
      )
      OR inkfish_current_role() = 'responsible_individual'
    )
  );

CREATE POLICY placement_isolation ON placement
  USING (inkfish_can_see_child(child_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_see_child(child_id)
  );

CREATE POLICY plan_isolation ON plan
  USING (inkfish_can_see_child(child_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_see_child(child_id)
  );

CREATE POLICY relationship_isolation ON relationship
  USING (inkfish_can_see_child(child_id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_see_child(child_id)
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE tenant_data_key TO inkfish_app;
GRANT SELECT, INSERT, UPDATE ON TABLE child, placement, plan, relationship TO inkfish_app;
REVOKE DELETE ON TABLE child, placement, plan, relationship FROM inkfish_app;
