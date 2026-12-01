-- T-080. FR-COM-1 / FR-COM-2.
-- Evidence packs and commissioner requests.
-- A commissioner sees an approved pack only when it is shared with their authority
-- and they already have a current placement and a signed agreement for that child.

CREATE TABLE evidence_pack (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  child_id uuid NOT NULL REFERENCES child (id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  contents jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  approved_by uuid REFERENCES app_user (id),
  approved_at timestamptz,
  shared_with_authority_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_pack_period CHECK (period_end >= period_start),
  CONSTRAINT evidence_pack_status CHECK (status IN ('draft', 'approved')),
  CONSTRAINT evidence_pack_decision CHECK (
    (status = 'draft' AND approved_by IS NULL AND approved_at IS NULL AND shared_with_authority_id IS NULL)
    OR (status = 'approved' AND approved_by IS NOT NULL AND approved_at IS NOT NULL)
  ),
  CONSTRAINT evidence_pack_authority_fk
    FOREIGN KEY (tenant_id, shared_with_authority_id) REFERENCES authority (tenant_id, id)
);

CREATE INDEX evidence_pack_tenant_child_idx ON evidence_pack (tenant_id, child_id);
CREATE INDEX evidence_pack_tenant_authority_idx ON evidence_pack (tenant_id, shared_with_authority_id);

CREATE TABLE commissioner_request (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  evidence_pack_id uuid NOT NULL REFERENCES evidence_pack (id),
  authority_id uuid NOT NULL,
  author_id uuid NOT NULL REFERENCES app_user (id),
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT commissioner_request_message_len CHECK (char_length(message) BETWEEN 1 AND 2000),
  CONSTRAINT commissioner_request_status CHECK (status IN ('open', 'answered')),
  CONSTRAINT commissioner_request_authority_fk
    FOREIGN KEY (tenant_id, authority_id) REFERENCES authority (tenant_id, id)
);

CREATE INDEX commissioner_request_tenant_pack_idx ON commissioner_request (tenant_id, evidence_pack_id);

CREATE TRIGGER evidence_pack_set_updated_at BEFORE UPDATE ON evidence_pack
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER commissioner_request_set_updated_at BEFORE UPDATE ON commissioner_request
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

CREATE OR REPLACE FUNCTION inkfish_can_see_evidence_pack(target_pack uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM evidence_pack AS pack
    WHERE pack.id = target_pack
      AND pack.tenant_id = inkfish_current_tenant_id()
      AND (
        (
          inkfish_current_role() IN (
            'residential_support_worker',
            'shift_lead',
            'registered_manager',
            'responsible_individual'
          )
          AND inkfish_can_see_child(pack.child_id)
        )
        OR (
          inkfish_current_role() = 'commissioner'
          AND pack.status = 'approved'
          AND pack.shared_with_authority_id = inkfish_current_authority_id()
          AND inkfish_can_see_child(pack.child_id)
        )
      )
  )
$$;

ALTER FUNCTION inkfish_can_see_evidence_pack(uuid) OWNER TO inkfish_rls;
REVOKE ALL ON FUNCTION inkfish_can_see_evidence_pack(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_can_see_evidence_pack(uuid) TO inkfish_app;
GRANT SELECT ON TABLE evidence_pack TO inkfish_rls;

ALTER TABLE evidence_pack ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_pack FORCE ROW LEVEL SECURITY;
ALTER TABLE commissioner_request ENABLE ROW LEVEL SECURITY;
ALTER TABLE commissioner_request FORCE ROW LEVEL SECURITY;

CREATE POLICY evidence_pack_isolation ON evidence_pack
  USING (inkfish_can_see_evidence_pack(id))
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN ('registered_manager', 'responsible_individual')
    AND inkfish_can_see_child(child_id)
  );

CREATE POLICY commissioner_request_isolation ON commissioner_request
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_see_evidence_pack(evidence_pack_id)
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      (
        inkfish_current_role() IN ('registered_manager', 'responsible_individual')
        AND inkfish_can_see_evidence_pack(evidence_pack_id)
      )
      OR (
        inkfish_current_role() = 'commissioner'
        AND authority_id = inkfish_current_authority_id()
        AND author_id = inkfish_current_user_id()
        AND inkfish_can_see_evidence_pack(evidence_pack_id)
      )
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE evidence_pack, commissioner_request TO inkfish_app;
REVOKE DELETE ON TABLE evidence_pack, commissioner_request FROM inkfish_app;
