// DECISION-1. Migrations run as the owner role. The application role is what the API uses.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

function loadLocalEnv() {
  let directory = process.cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    if (existsSync(path.join(directory, ".env.example"))) {
      for (const file of [".env", ".env.example"]) {
        const fullPath = path.join(directory, file);
        if (!existsSync(fullPath)) continue;
        for (const line of readFileSync(fullPath, "utf8").split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const separator = trimmed.indexOf("=");
          if (separator === -1) continue;
          const key = trimmed.slice(0, separator).trim();
          if (process.env[key] !== undefined) continue;
          process.env[key] = trimmed.slice(separator + 1).trim();
        }
      }
      return;
    }
    directory = path.dirname(directory);
  }
}

loadLocalEnv();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    // DECISION-4. Local synthetic organisation for development and staging.
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_MIGRATION_URL"),
  },
});
