import { expect, type Page } from "@playwright/test";
import { CAMERA_BARCODE, giveBrowserABlindReader } from "./fake-camera";
import { newBarcode, savedEntries, test } from "./signed-in-test";
import { movie, standInForScanLookup, standInForUsedUpLookups } from "./stand-ins";

async function typeBarcode(page: Page, code: string, button: "Save" | "Check") {
  await page.getByLabel("Or type the number").fill(code);
  await page.getByRole("button", { name: button, exact: true }).click();
}

test("reads a barcode with the camera, adds its movie and knows it afterwards", async ({ page, tag }) => {
  const title = `Camera film ${tag}`;
  await giveBrowserABlindReader(page);
  await standInForScanLookup(page, {
    code: CAMERA_BARCODE,
    productName: `${title} [Blu-ray] [1999]`,
    results: [movie(title, 1999)],
  });
  await page.goto("/scan");

  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByText(`Saved ${CAMERA_BARCODE}`)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Stop camera" }).click();
  await page.getByRole("button", { name: "Add 1 title" }).click();
  await expect(page.getByText("All done")).toBeVisible();

  const [entry] = await savedEntries(page, tag);
  expect(entry?.copies).toMatchObject([{ format: "Blu-Ray", barcode: CAMERA_BARCODE }]);

  await typeBarcode(page, CAMERA_BARCODE, "Save");
  await expect(page.getByText("You own this")).toBeVisible();
});

test("keeps a scan when lookups run out, and asks about a doubtful match later", async ({ page, tag }) => {
  const code = newBarcode();
  const title = `Remade film ${tag}`;
  await standInForUsedUpLookups(page);
  await page.goto("/scan");

  await typeBarcode(page, code, "Save");
  await expect(page.getByText(/Today's lookups for discs and games are used up/)).toBeVisible();
  await expect(page.getByText("1 waiting to be looked up")).toBeVisible();

  // The next day. Two movies share the title and the shop's name gives no year, so the app can't be sure.
  await page.unrouteAll();
  await standInForScanLookup(page, {
    code,
    productName: `${title} [DVD]`,
    results: [movie(title, 1960), movie(title, 1998)],
  });
  await page.reload();
  await expect(page.getByText("1 to check")).toBeVisible();
  await page.getByRole("button", { name: `Change the match for ${title}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: /1998/ }).click();
  await page.getByRole("button", { name: "Add 1 title" }).click();
  await expect(page.getByText("All done")).toBeVisible();

  const entries = await savedEntries(page, tag);
  expect(entries).toHaveLength(1);
  expect(entries[0]?.mediaItem.releaseDate).toContain("1998");
  expect(entries[0]?.copies).toMatchObject([{ format: "DVD", barcode: code }]);
});

test("remembers the type and format for the next visit", async ({ page }) => {
  await standInForUsedUpLookups(page);
  await page.goto("/scan");
  await page.getByLabel("What are you scanning?").click();
  await page.getByRole("option", { name: "TV shows" }).click();
  await page.getByRole("button", { name: "DVD", exact: true }).click();

  await page.reload();

  await expect(page.getByText("DVD is from last time.")).toBeVisible();
  await typeBarcode(page, newBarcode(), "Save");
  await expect(page.getByText(/· TV show · DVD/)).toBeAttached();
});

test("says whether a barcode is in the vault without saving it", async ({ page, tag }) => {
  const code = newBarcode();
  const title = `Owned film ${tag}`;
  await page.request.post("/api/catalog", {
    data: { ...movie(title, 1984), copies: [{ format: "DVD", barcode: code }] },
  });
  await page.goto("/scan");

  await page.getByRole("button", { name: "Do I own it?" }).click();
  await typeBarcode(page, code, "Check");

  await expect(page.getByText("You own this")).toBeVisible();
  await expect(page.getByText(new RegExp(title))).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing scanned yet.")).toBeVisible();
});
