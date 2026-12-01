import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { boundaryViolation } from "../../../../tools/eslint/module-boundaries.mjs";

const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function typescriptFiles(directory: string): string[] {
  const entries = readdirSync(directory);
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...typescriptFiles(fullPath));
      continue;
    }
    if (entry.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

describe("module boundaries", () => {
  it("rejects a deep import from another module", () => {
    const filename = path.join(srcRoot, "modules", "care", "care.service.ts");
    expect(boundaryViolation(filename, "../tenancy/tenancy.service")).toBeTruthy();
    expect(boundaryViolation(filename, "../tenancy/public")).toBeNull();
    expect(boundaryViolation(filename, "@modules/audit/audit.repository")).toBeTruthy();
    expect(boundaryViolation(filename, "@modules/audit/public")).toBeNull();
    const appModule = path.join(srcRoot, "app.module.ts");
    expect(boundaryViolation(appModule, "./modules/tenancy/tenancy.module")).toBeNull();
    expect(boundaryViolation(appModule, "./modules/tenancy/directory")).toBeTruthy();
  });

  it("allows imports inside the same module", () => {
    const filename = path.join(srcRoot, "modules", "care", "internal", "note.ts");
    expect(boundaryViolation(filename, "../care.service")).toBeNull();
  });

  it("keeps the API source on public module imports", () => {
    const importPattern = /(?:import|export)\s+(?:type\s+)?(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g;
    const violations: string[] = [];
    for (const file of typescriptFiles(srcRoot)) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(importPattern)) {
        const specifier = match[1];
        if (specifier === undefined) {
          continue;
        }
        const violation = boundaryViolation(file, specifier);
        if (violation !== null) {
          violations.push(`${file}: ${specifier}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
