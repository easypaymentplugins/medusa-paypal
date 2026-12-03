import js from "@eslint/js"
import tseslint from "typescript-eslint"

export default tseslint.config(
  {
    ignores: [".medusa/", "node_modules/", "dist/", "*.config.*"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // The codebase predates typed PayPal API responses; `any` removal is
      // tracked as its own effort rather than blocking every lint run.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrors: "none",
        },
      ],
      // Admin UI components use JSX; empty catch blocks are used deliberately
      // for best-effort metric/audit writes and are always commented.
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  }
)
