-- T-027. FR-REC-1, FR-REC-9. Reg 40 notification trail on care records.
-- Append-only. Actual outbound send is later (T-094); this table records who was notified and when.

CREATE TABLE notification (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  record_id uuid NOT NULL REFERENCES care_record (id),
  recipient text NOT NULL,
  method text NOT NULL,
  sent_at timestamptz NOT NULL,
  acknowledged_at timestamptz,
  notes text,
  notified_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT notification_recipient CHECK (recipient IN (
    'ofsted',
    'placing_authority',
    'police',
    'parent_carer',
    'named_person',
    'other'
  )),
  CONSTRAINT notification_method CHECK (method IN (
    'email',
    'phone',
    'portal',
    'in_person',
    'other'
  )),
  CONSTRAINT notification_named_person CHECK (
    (recipient = 'named_person' AND notified_user_id IS NOT NULL)
    OR (recipient <> 'named_person')
  )
);

CREATE INDEX notification_tenant_record_idx ON notification (tenant_id, record_id, sent_at DESC);

CREATE OR REPLACE FUNCTION inkfish_guard_notification()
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
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
      OR NEW.record_id IS DISTINCT FROM OLD.record_id
      OR NEW.recipient IS DISTINCT FROM OLD.recipient
      OR NEW.method IS DISTINCT FROM OLD.method
      OR NEW.sent_at IS DISTINCT FROM OLD.sent_at
      OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.notified_user_id IS DISTINCT FROM OLD.notified_user_id
      OR NEW.created_at IS DISTINCT FROM OLD.created_at
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
    THEN
      RAISE EXCEPTION 'notification is append-only' USING ERRCODE = '42501';
    END IF;
    IF OLD.acknowledged_at IS NOT NULL AND NEW.acknowledged_at IS DISTINCT FROM OLD.acknowledged_at THEN
      RAISE EXCEPTION 'notification acknowledgement cannot change' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'notification is append-only' USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER notification_append_only
  BEFORE UPDATE OR DELETE ON notification
  FOR EACH ROW
  EXECUTE FUNCTION inkfish_guard_notification();

REVOKE ALL ON FUNCTION inkfish_guard_notification() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inkfish_guard_notification() TO inkfish_app;

ALTER TABLE notification ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification FORCE ROW LEVEL SECURITY;

CREATE POLICY notification_isolation ON notification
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
    AND inkfish_current_role() IN (
      'shift_lead',
      'registered_manager',
      'responsible_individual'
    )
  );

GRANT SELECT, INSERT, UPDATE ON TABLE notification TO inkfish_app;
REVOKE DELETE ON TABLE notification FROM inkfish_app;
