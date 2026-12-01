import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

// DECISION-1: Prisma is the ORM. Schema, RLS policies and the session wrapper
// that sets app.tenant_id arrive in T-010.
// DECISION-2: One repository holds apps/web, apps/api, packages/*, services/ai and infra/.

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const webOrigin = process.env.APP_URL ?? "http://localhost:3000";
  app.enableCors({ origin: webOrigin, credentials: true });
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  const redisUrl = process.env.REDIS_URL;
  const migrationUrl = process.env.DATABASE_MIGRATION_URL;
  if (process.env.COMPLIANCE_WORKER === "true" && redisUrl && migrationUrl) {
    const nightly = await import("./modules/compliance/nightly");
    const queue = nightly.createComplianceQueue(redisUrl);
    await nightly.registerNightlySweep(queue);
    nightly.startComplianceWorker(redisUrl, migrationUrl);
  }
}

void bootstrap();
