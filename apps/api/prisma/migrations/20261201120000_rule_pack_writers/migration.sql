-- T-062. A shift lead or registered manager can record the software pack version
-- on the first on-save check. Approval columns stay empty until an RI sets them.

DROP POLICY rule_pack_version_isolation ON rule_pack_version;

CREATE POLICY rule_pack_version_isolation ON rule_pack_version
  USING (tenant_id = inkfish_current_tenant_id())
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND inkfish_current_role() IN (
      'responsible_individual',
      'tenant_admin',
      'registered_manager',
      'shift_lead'
    )
  );
