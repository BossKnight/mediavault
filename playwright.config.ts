import { defineConfig, devices } from "@playwright/test";
import { SIGNED_IN_STATE } from "./tests/e2e/account";
import { CAMERA_ARGS } from "./tests/e2e/fake-camera";

// Uses the Chrome that's already installed, as the page size check does, so there's no browser to download.
const chromePath = process.env.CHROME_PATH;

const DESKTOP = { viewport: { width: 1280, height: 800 } };
// Scanning is mostly done on a Pixel.
const PHONE = devices["Pixel 7"];

const signedIn = { dependencies: ["setup"], testIgnore: "main-flows.spec.ts" };

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  // Every test signs in to the same demo account.
  workers: 1,
  reporter: "list",
  use: {
    baseURL: process.env.NEXTAUTH_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    launchOptions: { args: CAMERA_ARGS, ...(chromePath && { executablePath: chromePath }) },
    ...(!chromePath && { channel: "chrome" }),
  },
  projects: [
    { name: "setup", testMatch: "shared.setup.ts" },
    // These sign in and out themselves, so they can't share a session.
    { name: "main flows", testMatch: "main-flows.spec.ts" },
    { name: "phone", ...signedIn, use: { ...PHONE, storageState: SIGNED_IN_STATE } },
    {
      name: "desktop",
      ...signedIn,
      // The Add item window only offers the scanner on phones and tablets.
      testIgnore: ["main-flows.spec.ts", "add-item-scan.spec.ts"],
      use: { ...DESKTOP, storageState: SIGNED_IN_STATE },
    },
  ],
});
