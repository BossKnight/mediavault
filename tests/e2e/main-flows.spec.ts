import { expect, test, type Page } from "@playwright/test";

const EMAIL = process.env.SEED_DEMO_EMAIL ?? "demo@mediavault.app";
const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "password123";

const createdEntryIds: string[] = [];

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Your vault", exact: true })).toBeVisible();
}

const uniqueTitle = (name: string) => `${name} ${crypto.randomUUID().slice(0, 8)}`;

async function readEntryId(response: { json: () => Promise<unknown> }): Promise<string> {
  const { entry } = (await response.json()) as { entry: { id: string } };
  createdEntryIds.push(entry.id);
  return entry.id;
}

test.afterEach(async ({ page }) => {
  for (const id of createdEntryIds.splice(0)) await page.request.delete(`/api/catalog/${id}`);
});

test("signs in, adds a title and finds it in the vault", async ({ page }) => {
  const title = uniqueTitle("Test film");
  // Search providers need API keys, so the title is one none of them lists.
  await page.route("**/api/search?*", (route) => route.fulfill({ json: { results: [] } }));
  await signIn(page);

  await page.getByRole("button", { name: "Add item" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Search", { exact: true }).fill(title);
  await dialog.getByRole("button", { name: "Add it by hand" }).click();
  await dialog.getByRole("button", { name: "Blu-Ray", exact: true }).click();
  const saved = page.waitForResponse((response) => response.url().endsWith("/api/catalog") && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Add to vault" }).click();
  await readEntryId(await saved);
  await page.goto("/vault");

  await expect(page.getByText(title).first()).toBeVisible();
});

test("keeps an edited copy after a reload", async ({ page }) => {
  await signIn(page);
  const response = await page.request.post("/api/catalog", {
    data: {
      source: "MANUAL",
      externalId: crypto.randomUUID(),
      mediaType: "MOVIE",
      title: uniqueTitle("Test film"),
      copies: [{ format: "DVD" }],
    },
  });
  const id = await readEntryId(response);

  await page.goto(`/item/${id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("tab", { name: "Edition" }).click();
  await page.getByRole("textbox", { name: /^Edition/ }).fill("Steelbook");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
  await page.reload();

  await expect(page.getByText(/Steelbook/).first()).toBeVisible();
  await expect(page.getByText(/DVD/).first()).toBeVisible();
});

test("asks to sign in again after signing out", async ({ page }) => {
  await signIn(page);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/vault");

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("gives the details the width a large window has to spare", async ({ page }) => {
  await signIn(page);
  const response = await page.request.post("/api/catalog", {
    data: { source: "MANUAL", externalId: crypto.randomUUID(), mediaType: "MOVIE", title: uniqueTitle("Test film"), copies: [] },
  });
  await readEntryId(response);
  await page.setViewportSize({ width: 1920, height: 1000 });

  await page.goto("/vault?type=MOVIE");

  const details = page.getByRole("complementary", { name: "Details" });
  await expect(details.getByRole("button", { name: "Edit" })).toBeVisible();
  expect((await details.boundingBox())?.width).toBeGreaterThan(680);
  // Wider than the window would mean the columns no longer fit beside each other.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
