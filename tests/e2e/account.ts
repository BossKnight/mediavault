import { expect, type Page } from "@playwright/test";

const EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@mediavault.app";
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "password123";

/** Where the one shared sign-in is kept. Git ignores this folder. */
export const SIGNED_IN_STATE = "test-results/signed-in.json";

export async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your vault", exact: true })).toBeVisible();
}
