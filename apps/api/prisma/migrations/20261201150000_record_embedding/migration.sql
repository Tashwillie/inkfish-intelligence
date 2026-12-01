-- T-071. FR-AI-4. DECISION-14.
-- Stub embeddings are 8 numbers produced in this service. No text is sent to an external model.
-- When an in-region embedding model is confirmed, replace this width in a new migration.
-- Similarity search filters by tenant, home and child before ordering by distance.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE record_embedding (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  record_id uuid NOT NULL REFERENCES care_record (id),
  home_id uuid NOT NULL REFERENCES home (id),
  child_id uuid NOT NULL REFERENCES child (id),
  model_id text NOT NULL,
  embedding vector(8) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT record_embedding_model_len CHECK (char_length(model_id) BETWEEN 1 AND 80),
  CONSTRAINT record_embedding_record_model UNIQUE (record_id, model_id)
);

CREATE INDEX record_embedding_tenant_home_idx ON record_embedding (tenant_id, home_id);
CREATE INDEX record_embedding_tenant_child_idx ON record_embedding (tenant_id, child_id);

ALTER TABLE record_embedding ENABLE ROW LEVEL SECURITY;
ALTER TABLE record_embedding FORCE ROW LEVEL SECURITY;

CREATE POLICY record_embedding_isolation ON record_embedding
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN (
          'registered_manager',
          'shift_lead',
          'residential_support_worker'
        )
        AND inkfish_home_in_scope(home_id)
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN (
          'registered_manager',
          'shift_lead',
          'residential_support_worker'
        )
        AND inkfish_home_in_scope(home_id)
      )
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE record_embedding TO inkfish_app;
REVOKE DELETE ON TABLE record_embedding FROM inkfish_app;
