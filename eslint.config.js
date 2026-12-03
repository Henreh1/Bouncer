import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import prettier from "eslint-config-prettier";

export default defineConfig(
  {
    // We've already checked the source, no point checking the compiled stuff too.
    ignores: ["dist/**", "coverage/**"],
  },
  {
    files: ["src/**/*.ts"],

    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],

    languageOptions: {
      parserOptions: {
        // Let ESLint use our tsconfig so it can catch type related issues too.
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },

    rules: {
      "prefer-const": "error",
      "no-var": "error",
      eqeqeq: ["error", "always"],
      "no-debugger": "error",

      // We went with TypeScript for a reason, please don't just slap any on everything :D
      "@typescript-eslint/no-explicit-any": "error",

      // Discord requests can fail. Make sure we're handling our promises.
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",

      // If we need a parameter but aren't using it, prefix it with an underscore.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "all",
          argsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },

  // Keep this last so ESLint and Prettier don't start arguing.
  prettier,
);
