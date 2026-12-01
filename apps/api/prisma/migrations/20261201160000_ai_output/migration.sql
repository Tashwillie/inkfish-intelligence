-- T-073. FR-AI-3 / FR-AI-5.
-- AI writes drafts only. A named person approves, edits or rejects. Nothing here changes compliance.

CREATE TABLE ai_output (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  home_id uuid NOT NULL REFERENCES home (id),
  output_type text NOT NULL,
  prompt_version text NOT NULL,
  model_id text NOT NULL,
  input_refs uuid[] NOT NULL DEFAULT '{}',
  output_text text NOT NULL,
  cited_record_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft',
  approver_id uuid REFERENCES app_user (id),
  decided_at timestamptz,
  edit_diff text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_output_type_len CHECK (char_length(output_type) BETWEEN 1 AND 80),
  CONSTRAINT ai_output_prompt_len CHECK (char_length(prompt_version) BETWEEN 1 AND 40),
  CONSTRAINT ai_output_model_len CHECK (char_length(model_id) BETWEEN 1 AND 80),
  CONSTRAINT ai_output_text_len CHECK (char_length(output_text) BETWEEN 1 AND 8000),
  CONSTRAINT ai_output_diff_len CHECK (edit_diff IS NULL OR char_length(edit_diff) <= 8000),
  CONSTRAINT ai_output_status CHECK (status IN ('draft', 'approved', 'rejected')),
  CONSTRAINT ai_output_decision CHECK (
    (status = 'draft' AND approver_id IS NULL AND decided_at IS NULL)
    OR (status IN ('approved', 'rejected') AND approver_id IS NOT NULL AND decided_at IS NOT NULL)
  )
);

CREATE INDEX ai_output_tenant_status_idx ON ai_output (tenant_id, status, created_at DESC);
CREATE INDEX ai_output_tenant_home_idx ON ai_output (tenant_id, home_id);

CREATE TRIGGER ai_output_set_updated_at BEFORE UPDATE ON ai_output
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE ai_output ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_output FORCE ROW LEVEL SECURITY;

CREATE POLICY ai_output_isolation ON ai_output
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN ('registered_manager', 'shift_lead')
        AND inkfish_home_in_scope(home_id)
      )
      OR created_by = inkfish_current_user_id()
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_current_role() = 'responsible_individual'
      OR (
        inkfish_current_role() IN ('registered_manager', 'shift_lead')
        AND inkfish_home_in_scope(home_id)
      )
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE ai_output TO inkfish_app;
REVOKE DELETE ON TABLE ai_output FROM inkfish_app;
