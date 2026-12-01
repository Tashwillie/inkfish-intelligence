-- T-090. FR-INT-1.
-- Local client credentials. WorkOS is not used: its region is not confirmed.
-- Lookup functions compare a hash and return no secret.

CREATE TABLE api_client (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  name text NOT NULL,
  client_key text NOT NULL UNIQUE,
  secret_hash text NOT NULL,
  scopes text[] NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT api_client_name_len CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT api_client_scopes CHECK (cardinality(scopes) BETWEEN 1 AND 20)
);

CREATE TABLE api_access_token (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  api_client_id uuid NOT NULL REFERENCES api_client (id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE idempotency_key (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  api_client_id uuid NOT NULL REFERENCES api_client (id),
  idempotency_key text NOT NULL,
  request_hash text NOT NULL,
  status_code integer NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT idempotency_key_unique UNIQUE (tenant_id, api_client_id, idempotency_key),
  CONSTRAINT idempotency_key_len CHECK (char_length(idempotency_key) BETWEEN 8 AND 200)
);

CREATE TABLE api_rate_bucket (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  api_client_id uuid NOT NULL REFERENCES api_client (id),
  window_start timestamptz NOT NULL,
  hits integer NOT NULL,
  CONSTRAINT api_rate_bucket_unique UNIQUE (api_client_id, window_start),
  CONSTRAINT api_rate_bucket_hits CHECK (hits >= 0)
);

CREATE INDEX api_client_tenant_idx ON api_client (tenant_id);
CREATE INDEX api_access_token_client_idx ON api_access_token (api_client_id);

CREATE TRIGGER api_client_set_updated_at BEFORE UPDATE ON api_client
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE api_client ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_client FORCE ROW LEVEL SECURITY;
ALTER TABLE api_access_token ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_access_token FORCE ROW LEVEL SECURITY;
ALTER TABLE idempotency_key ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_key FORCE ROW LEVEL SECURITY;
ALTER TABLE api_rate_bucket ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_rate_bucket FORCE ROW LEVEL SECURITY;

CREATE POLICY api_client_isolation ON api_client
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

CREATE POLICY api_access_token_isolation ON api_access_token
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

CREATE POLICY idempotency_key_isolation ON idempotency_key
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

CREATE POLICY api_rate_bucket_isolation ON api_rate_bucket
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

GRANT SELECT, INSERT, UPDATE ON TABLE api_client, api_access_token, idempotency_key, api_rate_bucket TO inkfish_app;
REVOKE DELETE ON TABLE api_client, api_access_token, idempotency_key, api_rate_bucket FROM inkfish_app;

CREATE OR REPLACE FUNCTION inkfish_match_api_client(p_client_key text, p_secret_hash text)
RETURNS TABLE (client_id uuid, tenant_id uuid, scopes text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT client.id, client.tenant_id, client.scopes
  FROM api_client AS client
  WHERE client.client_key = p_client_key
    AND client.secret_hash = p_secret_hash
    AND client.revoked_at IS NULL
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION inkfish_match_api_token(p_token_hash text)
RETURNS TABLE (client_id uuid, tenant_id uuid, scopes text[])
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT token.api_client_id, token.tenant_id, client.scopes
  FROM api_access_token AS token
  JOIN api_client AS client ON client.id = token.api_client_id
  WHERE token.token_hash = p_token_hash
    AND token.expires_at > now()
    AND client.revoked_at IS NULL
  LIMIT 1
$$;

ALTER FUNCTION inkfish_match_api_client(text, text) OWNER TO inkfish_rls;
ALTER FUNCTION inkfish_match_api_token(text) OWNER TO inkfish_rls;
REVOKE ALL ON FUNCTION inkfish_match_api_client(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inkfish_match_api_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_match_api_client(text, text), inkfish_match_api_token(text) TO inkfish_app;
GRANT SELECT ON TABLE api_client, api_access_token TO inkfish_rls;
