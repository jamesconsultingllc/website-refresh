import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import jsxA11y from "eslint-plugin-jsx-a11y";
import i18next from "eslint-plugin-i18next";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", ".features-gen", "playwright-report", "test-results"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      "jsx-a11y": jsxA11y,
      i18next,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  // Generated shadcn/ui primitives — forwardRef wrappers whose accessible
  // content comes from props the linter can't statically see. Disable the
  // a11y "must have content" / empty-interface rules for these files.
  // Also disable react-refresh because shadcn primitives intentionally
  // co-locate component variants/constants (cva configs, context objects)
  // with their components — splitting them into separate files just to
  // satisfy fast-refresh would diverge from upstream shadcn templates and
  // make future component upgrades a manual merge.
  {
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "jsx-a11y/heading-has-content": "off",
      "jsx-a11y/anchor-has-content": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "react-refresh/only-export-components": "off",
    },
  },
  // playwright-bdd requires destructuring on the first step arg, so `({}, ...)`
  // is the canonical pattern when the step doesn't need page/context.
  {
    files: ["features/**/*.{ts,tsx}"],
    rules: {
      "no-empty-pattern": "off",
    },
  },
  // i18n: enforce no hardcoded user-visible strings in source, but only in
  // application code (pages/components). Tests, BDD steps, and infrastructure
  // assert on literal strings by design.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/**/*.test.{ts,tsx}",
      "src/**/*.spec.{ts,tsx}",
      "src/test/**",
      "src/i18n/**",
      "src/components/ui/**",
    ],
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          markup: "all",
          "jsx-attributes": {
            include: ["alt", "title", "aria-label", "placeholder", "label"],
          },
          callees: { exclude: ["t", "i18n(ext)?", "Trans"] },
          words: {
            exclude: [
              "[0-9!-/:-@[-`{-~]+",
              "[A-Z_-]+",
            ],
          },
        },
      ],
    },
  },
);
