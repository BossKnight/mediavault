import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";
import { requireTestDatabaseUrl } from "./lib/test-database-url";

export default function applyMigrations(project: TestProject) {
  const databaseUrl = requireTestDatabaseUrl(project.config.env.DATABASE_URL);
  // Creates the database when it doesn't exist yet.
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: ["ignore", "ignore", "inherit"],
    shell: process.platform === "win32",
  });
}
