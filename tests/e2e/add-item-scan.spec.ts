import { expect } from "@playwright/test";
import { CAMERA_BARCODE, giveBrowserABlindReader } from "./fake-camera";
import { savedEntries, test } from "./signed-in-test";
import { movie } from "./stand-ins";

test("scans a barcode from the Add item window and saves its movie", async ({ page, tag }) => {
  const title = `Window film ${tag}`;
  await giveBrowserABlindReader(page);
  await page.route("**/api/barcode?*", (route) => route.fulfill({ json: { results: [movie(title, 2001)] } }));
  await page.goto("/vault");

  await page.getByRole("button", { name: "Add item" }).first().click();
  const dialog = page.getByRole("dialog");
  // The camera starts on its own here.
  await dialog.getByRole("button", { name: "Scan barcode" }).click();
  await expect(dialog.getByText(title)).toBeVisible({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "DVD", exact: true }).click();
  await dialog.getByRole("button", { name: "Add to vault" }).click();
  // Exact, because "Add another copy" is there before anything is saved.
  await expect(dialog.getByRole("button", { name: "Add another", exact: true })).toBeVisible();

  const [entry] = await savedEntries(page, tag);
  expect(entry?.copies).toMatchObject([{ format: "DVD", barcode: CAMERA_BARCODE }]);
});
