-- T-094. FR-INT-5. DECISION-15.
-- Email is queued for Amazon SES in eu-west-2. SMS is not sent: no provider is chosen.
-- Bodies must not contain a person's name.

CREATE TABLE email_message (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  to_address text NOT NULL,
  subject text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT email_message_status CHECK (status IN ('queued', 'sent', 'failed')),
  CONSTRAINT email_message_lengths CHECK (
    char_length(subject) BETWEEN 1 AND 120
    AND char_length(body) BETWEEN 1 AND 1000
  )
);

ALTER TABLE email_message ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_message FORCE ROW LEVEL SECURITY;

CREATE POLICY email_message_isolation ON email_message
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

GRANT SELECT, INSERT, UPDATE ON TABLE email_message TO inkfish_app;
REVOKE DELETE ON TABLE email_message FROM inkfish_app;
