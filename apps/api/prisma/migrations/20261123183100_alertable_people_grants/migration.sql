-- T-031. FR-REC-9. inkfish_alertable_people() runs as inkfish_rls and needs SELECT.
GRANT SELECT ON TABLE app_user, role_assignment TO inkfish_rls;
