import js from "@eslint/js";
import globals from "globals";
import hooks from "eslint-plugin-react-hooks";
import { reactQuality } from "./lint/react-quality.mjs";
import eveLens from "./lint/eslint-plugin.mjs";

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/storybook-static/**",
      "**/.next/**",
      "**/generated/**",
      "**/.eve-lens/**",
      "examples/live-agent/.eve/**",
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
    plugins: { "eve-lens": eveLens },
    rules: {
      ...js.configs.recommended.rules,
      "eve-lens/no-comments": "error",
      "eve-lens/jsx-uses-vars": "error",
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
];
