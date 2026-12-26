import { defineConfig } from "@playwright/test";

// Uses the Chrome that's already installed, as the page size check does, so there's no browser to download.
const chromePath = process.env.CHROME_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  // Every test signs in to the same demo account.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.NEXTAUTH_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    ...(chromePath ? { launchOptions: { executablePath: chromePath } } : { channel: "chrome" }),
  },
});
