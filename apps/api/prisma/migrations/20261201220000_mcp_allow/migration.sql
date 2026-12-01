-- T-092. FR-INT-6. DECISION-18.
-- The allow-list is empty until a tenant adds a client. No row means MCP is off.

CREATE TABLE mcp_allow (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  client_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT mcp_allow_client UNIQUE (tenant_id, client_key),
  CONSTRAINT mcp_allow_key_len CHECK (char_length(client_key) BETWEEN 4 AND 80)
);

ALTER TABLE mcp_allow ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_allow FORCE ROW LEVEL SECURITY;

CREATE POLICY mcp_allow_isolation ON mcp_allow
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

GRANT SELECT, INSERT, UPDATE ON TABLE mcp_allow TO inkfish_app;
REVOKE DELETE ON TABLE mcp_allow FROM inkfish_app;
