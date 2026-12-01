-- T-022. FR-CMP-6.
-- Versioned framework data. Seeded per tenant. The application role can read;
-- writes are migration-owner seed only for now.

CREATE TABLE framework (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  code text NOT NULL,
  version integer NOT NULL,
  title text NOT NULL,
  status text NOT NULL,
  effective_from date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT framework_version CHECK (version >= 1),
  CONSTRAINT framework_status CHECK (status IN ('draft', 'active', 'retired')),
  CONSTRAINT framework_code_version UNIQUE (tenant_id, code, version)
);

CREATE INDEX framework_tenant_status_idx ON framework (tenant_id, status);

CREATE TABLE regulation_ref (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  code text NOT NULL,
  title text NOT NULL,
  summary text,
  url text,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT regulation_ref_code UNIQUE (tenant_id, code)
);

CREATE INDEX regulation_ref_tenant_idx ON regulation_ref (tenant_id);

CREATE TABLE quality_standard (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  framework_id uuid NOT NULL REFERENCES framework (id),
  code text NOT NULL,
  title text NOT NULL,
  regulation_ref_id uuid NOT NULL REFERENCES regulation_ref (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quality_standard_code CHECK (code ~ '^QS[1-9]$'),
  CONSTRAINT quality_standard_per_framework UNIQUE (tenant_id, framework_id, code)
);

CREATE INDEX quality_standard_tenant_framework_idx ON quality_standard (tenant_id, framework_id);

CREATE TABLE evaluation_area (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  framework_id uuid NOT NULL REFERENCES framework (id),
  code text NOT NULL,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evaluation_area_code UNIQUE (tenant_id, framework_id, code)
);

CREATE INDEX evaluation_area_tenant_framework_idx ON evaluation_area (tenant_id, framework_id);

CREATE TABLE criterion (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  area_id uuid NOT NULL REFERENCES evaluation_area (id),
  statement text NOT NULL,
  grade_level text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT criterion_grade CHECK (grade_level IN ('expected', 'strong', 'exceptional'))
);

CREATE INDEX criterion_tenant_area_idx ON criterion (tenant_id, area_id);

CREATE TABLE criterion_standard (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  criterion_id uuid NOT NULL REFERENCES criterion (id),
  quality_standard_id uuid NOT NULL REFERENCES quality_standard (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT criterion_standard_unique UNIQUE (tenant_id, criterion_id, quality_standard_id)
);

CREATE INDEX criterion_standard_tenant_idx ON criterion_standard (tenant_id, quality_standard_id);

CREATE TABLE evidence_rule (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant (id),
  framework_id uuid NOT NULL REFERENCES framework (id),
  criterion_id uuid NOT NULL REFERENCES criterion (id),
  rule_code text NOT NULL,
  description text NOT NULL,
  regulation_ref_id uuid REFERENCES regulation_ref (id),
  record_types text[] NOT NULL DEFAULT '{}',
  conditions jsonb NOT NULL DEFAULT '{}'::jsonb,
  thresholds jsonb NOT NULL DEFAULT '{}'::jsonb,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_rule_scope CHECK (scope IN ('home', 'child')),
  CONSTRAINT evidence_rule_code UNIQUE (tenant_id, framework_id, rule_code)
);

CREATE INDEX evidence_rule_tenant_framework_idx ON evidence_rule (tenant_id, framework_id);

CREATE TRIGGER framework_set_updated_at BEFORE UPDATE ON framework
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER regulation_ref_set_updated_at BEFORE UPDATE ON regulation_ref
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER quality_standard_set_updated_at BEFORE UPDATE ON quality_standard
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER evaluation_area_set_updated_at BEFORE UPDATE ON evaluation_area
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER criterion_set_updated_at BEFORE UPDATE ON criterion
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();
CREATE TRIGGER evidence_rule_set_updated_at BEFORE UPDATE ON evidence_rule
  FOR EACH ROW EXECUTE FUNCTION inkfish_set_updated_at();

ALTER TABLE framework ENABLE ROW LEVEL SECURITY;
ALTER TABLE framework FORCE ROW LEVEL SECURITY;
ALTER TABLE regulation_ref ENABLE ROW LEVEL SECURITY;
ALTER TABLE regulation_ref FORCE ROW LEVEL SECURITY;
ALTER TABLE quality_standard ENABLE ROW LEVEL SECURITY;
ALTER TABLE quality_standard FORCE ROW LEVEL SECURITY;
ALTER TABLE evaluation_area ENABLE ROW LEVEL SECURITY;
ALTER TABLE evaluation_area FORCE ROW LEVEL SECURITY;
ALTER TABLE criterion ENABLE ROW LEVEL SECURITY;
ALTER TABLE criterion FORCE ROW LEVEL SECURITY;
ALTER TABLE criterion_standard ENABLE ROW LEVEL SECURITY;
ALTER TABLE criterion_standard FORCE ROW LEVEL SECURITY;
ALTER TABLE evidence_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_rule FORCE ROW LEVEL SECURITY;

CREATE POLICY framework_isolation ON framework
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY regulation_ref_isolation ON regulation_ref
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY quality_standard_isolation ON quality_standard
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY evaluation_area_isolation ON evaluation_area
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY criterion_isolation ON criterion
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY criterion_standard_isolation ON criterion_standard
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

CREATE POLICY evidence_rule_isolation ON evidence_rule
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (tenant_id = inkfish_current_tenant_id());

GRANT SELECT ON TABLE
  framework,
  regulation_ref,
  quality_standard,
  evaluation_area,
  criterion,
  criterion_standard,
  evidence_rule
TO inkfish_app;

REVOKE INSERT, UPDATE, DELETE ON TABLE
  framework,
  regulation_ref,
  quality_standard,
  evaluation_area,
  criterion,
  criterion_standard,
  evidence_rule
FROM inkfish_app;
