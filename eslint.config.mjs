import js from "@eslint/js";
import globals from "globals";
import hooks from "eslint-plugin-react-hooks";
import { reactQuality } from "./lint/react-quality.mjs";
import even from "./lint/eslint-plugin.mjs";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/storybook-static/**",
      "**/.next/**",
      "**/generated/**",
      "**/.even/**",
      "**/coverage/**",
    ],
  },
  {
    files: ["**/*.{js,jsx,mjs}"],
    ...js.configs.recommended,
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.node,
    },
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
    plugins: { even },
    rules: {
      ...js.configs.recommended.rules,
      "even/no-comments": "error",
      "even/jsx-uses-vars": "error",
      "no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^React$",
          caughtErrors: "none",
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    files: ["frontend/**/*.{js,jsx,mjs}"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ["frontend/src/**/*.{js,jsx}", "frontend/.storybook/**/*.{js,jsx}"],
    ...reactQuality,
    plugins: { ...reactQuality.plugins, "react-hooks": hooks },
  },
  {
    files: ["frontend/src/**/*.test.{js,jsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["axe-core", "axe-core/**"],
              message:
                "Run axe against rendered stories with npm --prefix frontend run test:browser. Use component assertions for roles, names, and keyboard behavior.",
            },
          ],
        },
      ],
    },
  },
];
