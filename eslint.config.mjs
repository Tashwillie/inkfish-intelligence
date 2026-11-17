import eslint from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { moduleBoundariesRule } from "./tools/eslint/module-boundaries.mjs";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "design/**",
      "docs/**",
      "**/.venv/**",
    ],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: {
      inkfish: {
        rules: {
          "module-boundaries": moduleBoundariesRule,
        },
      },
    },
    rules: {
      "inkfish/module-boundaries": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
);
