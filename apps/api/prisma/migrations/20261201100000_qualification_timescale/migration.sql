-- T-054. FR-LMS-6. DECISION-13.
-- Editable qualification timescales, held as framework data and marked unverified.
-- The application may change within_months. It does not set verified = true.

CREATE TABLE qualification_timescale (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  qualification_type text NOT NULL,
  within_months integer NOT NULL,
  regulation_code text NOT NULL,
  title text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT qualification_timescale_type CHECK (qualification_type IN ('L3', 'L5')),
  CONSTRAINT qualification_timescale_months CHECK (within_months BETWEEN 1 AND 120),
  CONSTRAINT qualification_timescale_code_len CHECK (char_length(regulation_code) BETWEEN 1 AND 40),
  CONSTRAINT qualification_timescale_title_len CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT qualification_timescale_unique UNIQUE (tenant_id, qualification_type)
);

CREATE INDEX qualification_timescale_tenant_idx ON qualification_timescale (tenant_id);

-- One external qualification of each type per person.
CREATE UNIQUE INDEX qualification_staff_type_unique ON qualification (tenant_id, staff_id, type);

CREATE TRIGGER qualification_timescale_set_updated_at BEFORE UPDATE ON qualification_timescale
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE qualification_timescale ENABLE ROW LEVEL SECURITY;
ALTER TABLE qualification_timescale FORCE ROW LEVEL SECURITY;

-- Managers, the responsible individual and tenant admins. Commissioners cannot see it.
CREATE POLICY qualification_timescale_isolation ON qualification_timescale
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_can_manage_learning()
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE qualification_timescale TO inkfish_app;
