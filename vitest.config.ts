import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

const DATABASE_TESTS = "**/*.db.test.ts";
const IGNORED = ["node_modules", ".next", "tests/e2e"];

// Only this one value is read from .env, so real API keys never reach the tests.
const envPath = path.resolve(import.meta.dirname, ".env");
const envFile = existsSync(envPath) ? parseEnv(readFileSync(envPath, "utf8")) : {};
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? envFile.TEST_DATABASE_URL ?? "";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    // Component tests opt in with a `// @vitest-environment jsdom` pragma at the top of the file.
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          setupFiles: ["./vitest.setup.ts"],
          exclude: [...IGNORED, DATABASE_TESTS],
        },
      },
      {
        extends: true,
        test: {
          name: "db",
          include: [DATABASE_TESTS],
          exclude: IGNORED,
          globalSetup: ["./vitest.db-global-setup.ts"],
          setupFiles: ["./vitest.db-setup.ts"],
          env: { DATABASE_URL: testDatabaseUrl },
          // All files share one database.
          fileParallelism: false,
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "."),
    },
  },
});
