import tseslint from "typescript-eslint";
import js from "@eslint/js";
import globals from "globals";
export default [
  {
    ...js.configs.recommended,
    files: ["backend/**/*.js"],
    languageOptions: { globals: globals.node },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  ...tseslint.configs.recommended.map((c) => ({
    ...c,
    files: ["frontend/**/*.ts", "frontend/**/*.tsx"],
  })),
];
