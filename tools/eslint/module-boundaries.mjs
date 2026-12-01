import fs from "node:fs";
import path from "node:path";

export const MODULE_BOUNDARY_MESSAGE =
  "Import another module only through its public.ts file.";

/**
 * A module is a directory under `modules/` that exposes public.ts.
 * @param {string} filePath
 * @returns {{ name: string, tail: string } | null}
 */
function moduleRef(filePath) {
  const parts = filePath.split(/[/\\]/);
  const index = parts.lastIndexOf("modules");
  if (index === -1) {
    return null;
  }
  const name = parts[index + 1];
  if (name === undefined || name.includes(".")) {
    return null;
  }
  const root = parts.slice(0, index + 2).join(path.sep);
  if (!fs.existsSync(path.join(root, "public.ts"))) {
    return null;
  }
  return { name, tail: parts.slice(index + 2).join("/") };
}

/**
 * @param {string} filename
 * @param {string} importSource
 * @returns {string | null}
 */
function resolveImport(filename, importSource) {
  if (importSource.startsWith(".")) {
    return path.resolve(path.dirname(filename), importSource);
  }
  if (!importSource.startsWith("@modules/")) {
    return null;
  }
  const parts = filename.split(/[/\\]/);
  const index = parts.lastIndexOf("modules");
  if (index === -1) {
    return null;
  }
  const modulesDir = parts.slice(0, index + 1).join(path.sep);
  return path.join(modulesDir, importSource.slice("@modules/".length));
}

/**
 * @param {string} filename
 * @param {string} importSource
 * @returns {string | null}
 */
export function boundaryViolation(filename, importSource) {
  const resolved = resolveImport(filename, importSource);
  if (resolved === null) {
    return null;
  }
  const target = moduleRef(resolved);
  if (target === null) {
    return null;
  }
  const current = moduleRef(filename);
  if (current !== null && current.name === target.name) {
    return null;
  }
  if (target.tail === "public" || target.tail === "public.ts") {
    return null;
  }
  // The composition root wires Nest modules. Feature code still uses public.ts.
  if (current === null && target.tail.endsWith(".module")) {
    return null;
  }
  return MODULE_BOUNDARY_MESSAGE;
}

export const moduleBoundariesRule = {
  meta: {
    type: "problem",
    docs: {
      description: "A module may import another module only through public.ts.",
    },
    schema: [],
    messages: {
      deep: MODULE_BOUNDARY_MESSAGE,
    },
  },
  create(context) {
    /**
     * @param {import("eslint").Rule.Node & { source?: { value?: unknown } | null }} node
     */
    function check(node) {
      const value = node.source?.value;
      if (typeof value !== "string") {
        return;
      }
      const violation = boundaryViolation(context.filename, value);
      if (violation === null) {
        return;
      }
      context.report({ node, messageId: "deep" });
    }

    return {
      ImportDeclaration: check,
      ExportAllDeclaration: check,
      ExportNamedDeclaration: check,
    };
  },
};
