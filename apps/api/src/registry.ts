import { AI_GATEWAY_MODULE } from "./modules/ai-gateway/public";
import { AUDIT_MODULE } from "./modules/audit/public";
import { CARE_MODULE } from "./modules/care/public";
import { CHILD_MODULE } from "./modules/child/public";
import { COMPLIANCE_MODULE } from "./modules/compliance/public";
import { EVIDENCE_MODULE } from "./modules/evidence/public";
import { INTEGRATION_MODULE } from "./modules/integration/public";
import { LEARNING_MODULE } from "./modules/learning/public";
import { MCP_MODULE } from "./modules/mcp/public";
import { TENANCY_MODULE } from "./modules/tenancy/public";
import { WORKFORCE_MODULE } from "./modules/workforce/public";

/** Composition root. Other code imports a module only through its public.ts file. */
export const MVP_MODULES = [
  TENANCY_MODULE,
  CARE_MODULE,
  CHILD_MODULE,
  WORKFORCE_MODULE,
  LEARNING_MODULE,
  COMPLIANCE_MODULE,
  EVIDENCE_MODULE,
  AI_GATEWAY_MODULE,
  INTEGRATION_MODULE,
  MCP_MODULE,
  AUDIT_MODULE,
] as const;

export type MvpModule = (typeof MVP_MODULES)[number];
