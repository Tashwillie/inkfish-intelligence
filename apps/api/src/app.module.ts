import { Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { AuditModule } from "./modules/audit/audit.module";
import { AuditInterceptor } from "./modules/audit/public";
import { AiModule } from "./modules/ai-gateway/ai.module";
import { CareModule } from "./modules/care/care.module";
import { ComplianceModule } from "./modules/compliance/compliance.module";
import { EvidenceModule } from "./modules/evidence/evidence.module";
import { ChildModule } from "./modules/child/child.module";
import { HealthModule } from "./health/health.module";
import { IntegrationModule } from "./modules/integration/integration.module";
import { LearningModule } from "./modules/learning/learning.module";
import { McpModule } from "./modules/mcp/mcp.module";
import { TenancyModule } from "./modules/tenancy/tenancy.module";
import { WorkforceModule } from "./modules/workforce/workforce.module";

@Module({
  imports: [
    HealthModule,
    TenancyModule,
    AuditModule,
    ChildModule,
    CareModule,
    AiModule,
    ComplianceModule,
    EvidenceModule,
    WorkforceModule,
    IntegrationModule,
    LearningModule,
    McpModule,
  ],
  providers: [{ provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
})
export class AppModule {}

