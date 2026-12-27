import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

// Comments don't count, so explaining a decision never costs a file its place under the limit.
const warnAbove = (max) => ["warn", { max, skipBlankLines: true, skipComments: true }];

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  // The limits in .claude/rules/general-style.md. They warn rather than fail because older files are still over them,
  // and those are split when they next change.
  {
    files: ["**/*.ts"],
    rules: { "max-lines": warnAbove(300), "max-lines-per-function": warnAbove(40) },
  },
  {
    // ESLint can't tell a component from a helper, so only the whole file is measured.
    files: ["**/*.tsx"],
    rules: { "max-lines": warnAbove(200) },
  },
  {
    // A test's describe block is one long function by design.
    files: ["**/*.test.{ts,tsx}", "**/__tests__/**", "tests/**"],
    rules: { "max-lines": "off", "max-lines-per-function": "off" },
  },
  {
    ignores: [".next/**", "node_modules/**", "prisma/generated/**"],
  },
];

export default eslintConfig;
