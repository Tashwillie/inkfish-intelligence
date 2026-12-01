-- T-082. FR-COM-4.
-- A commissioner can see their agreement. They cannot sign it themselves.
-- A registered manager, responsible individual or tenant admin records the signature.

DROP POLICY data_sharing_agreement_isolation ON data_sharing_agreement;

CREATE POLICY data_sharing_agreement_isolation ON data_sharing_agreement
  USING (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR inkfish_current_role() = 'registered_manager'
      OR (
        inkfish_current_role() = 'commissioner'
        AND authority_id = inkfish_current_authority_id()
      )
    )
  )
  WITH CHECK (
    tenant_id = inkfish_current_tenant_id()
    AND (
      inkfish_tenant_wide()
      OR inkfish_current_role() = 'registered_manager'
    )
  );
