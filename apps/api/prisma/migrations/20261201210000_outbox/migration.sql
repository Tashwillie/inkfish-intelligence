-- T-091. FR-INT-2.
-- Outbox rows carry ids only. The dispatcher signs the body and retries with backoff.

CREATE TABLE webhook_subscription (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  url text NOT NULL,
  events text[] NOT NULL,
  secret text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT webhook_subscription_url CHECK (url ~ '^https://'),
  CONSTRAINT webhook_subscription_events CHECK (cardinality(events) BETWEEN 1 AND 5)
);

CREATE TABLE outbox_event (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT outbox_event_type CHECK (event_type IN (
    'record.signed',
    'incident.created',
    'rule.status_changed',
    'evidence_pack.approved',
    'staff.training_expiring'
  )),
  CONSTRAINT outbox_event_status CHECK (status IN ('pending', 'delivered', 'failed')),
  CONSTRAINT outbox_event_attempts CHECK (attempts >= 0)
);

CREATE INDEX outbox_event_due_idx ON outbox_event (status, next_attempt_at);

CREATE TRIGGER webhook_subscription_set_updated_at BEFORE UPDATE ON webhook_subscription
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE webhook_subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_subscription FORCE ROW LEVEL SECURITY;
ALTER TABLE outbox_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_event FORCE ROW LEVEL SECURITY;

CREATE POLICY webhook_subscription_isolation ON webhook_subscription
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide());

CREATE POLICY outbox_event_isolation ON outbox_event
  USING (tenant_id = inkfish_current_tenant_id() AND inkfish_tenant_wide())
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR inkfish_current_role() = 'registered_manager'
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE webhook_subscription, outbox_event TO inkfish_app;
REVOKE DELETE ON TABLE webhook_subscription, outbox_event FROM inkfish_app;
GRANT SELECT ON TABLE webhook_subscription, outbox_event TO inkfish_rls;
