// T-018. NFR-6. DECISION-4. Local synthetic seed only.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { applySyntheticSeed, syntheticOrganisation } from "../src/modules/tenancy/public";


async function main() {
  loadLocalEnv();

  const migrationUrl = process.env.DATABASE_MIGRATION_URL;
  if (!migrationUrl) {
    throw new Error("DATABASE_MIGRATION_URL is not set. Start the local database with compose.yaml.");
  }

  const owner = new Client({ connectionString: migrationUrl });
  await owner.connect();
  try {
    await applySyntheticSeed(owner);
    console.log(
      `Seeded ${syntheticOrganisation.name}: ${syntheticOrganisation.homes.length} homes, ${syntheticOrganisation.people.length} people, ${syntheticOrganisation.authorities.length} authorities.`,
    );
  } finally {
    await owner.end();
  }
}

function loadLocalEnv() {
  let directory = path.dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 5; depth += 1) {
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

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
