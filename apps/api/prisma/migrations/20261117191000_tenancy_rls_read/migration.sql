-- The shared-home check runs as inkfish_rls. Row-level security is bypassed by that role,
-- but table privileges are not, so it needs a read on role assignments.

GRANT USAGE ON SCHEMA public TO inkfish_rls;
GRANT SELECT ON TABLE role_assignment TO inkfish_rls;
