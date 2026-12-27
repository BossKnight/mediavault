import { expect, type Page } from "@playwright/test";
import { savedEntries, test } from "./signed-in-test";
import { movie, standInForSearch } from "./stand-ins";

async function chooseList(page: Page, lines: string[]) {
  await page.getByLabel("CSV or text file").setInputFiles({
    name: "shelf.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(lines.join("\n")),
  });
  await page.getByRole("button", { name: "Find these titles" }).click();
}

test("imports a list, asks about doubtful titles and adds nothing twice", async ({ page, tag }) => {
  const [certain, remade, unknown] = [`Certain film ${tag}`, `Remade film ${tag}`, `Unknown film ${tag}`];
  await standInForSearch(page, {
    [certain]: [movie(certain, 1979)],
    [remade]: [movie(remade, 1960), movie(remade, 1998)],
  });
  await page.goto("/import");

  await chooseList(page, [
    "Title,Type,Format,Year",
    `${certain},Movie,Blu-ray + DVD,1979`,
    `${remade},Movie,DVD,`,
    `${unknown},Movie,VHS,`,
  ]);
  await expect(page.getByText("2 titles need a look")).toBeVisible();
  await page.getByRole("button", { name: `Change the match for ${remade}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: /1998/ }).click();
  await page.getByRole("button", { name: `Skip ${unknown}` }).click();
  await page.getByRole("button", { name: "Add 2 titles" }).click();
  await expect(page.getByText("Done. 2 titles in your vault.")).toBeVisible();

  await page.getByRole("button", { name: "Import another list" }).click();
  await chooseList(page, ["Title,Type,Format,Year", `${certain},Movie,DVD,1979`]);
  await page.getByRole("button", { name: "Add 1 title" }).click();
  await expect(page.getByText("Done. 1 title in your vault.")).toBeVisible();
  await page.locator("summary", { hasText: "In your vault" }).click();
  await expect(page.getByText("Already in your vault")).toBeVisible();

  const entries = await savedEntries(page, tag);
  const formatsByTitle = Object.fromEntries(
    entries.map(({ mediaItem, copies }) => [mediaItem.title, copies.map(({ format }) => format).sort()]),
  );
  expect(formatsByTitle).toEqual({ [certain]: ["Blu-Ray", "DVD"], [remade]: ["DVD"] });
  expect(entries.find(({ mediaItem }) => mediaItem.title === remade)?.mediaItem.releaseDate).toContain("1998");
});

test("names the lines it can't read and imports the rest", async ({ page, tag }) => {
  const title = `Readable film ${tag}`;
  await standInForSearch(page, { [title]: [movie(title, 1986)] });
  await page.goto("/import");

  await chooseList(page, ["Title,Type,Year", `${title},Movie,1986`, `Broken film ${tag},Cassette,1986`]);
  await expect(page.getByText(/Line 3: “Cassette” isn't a type/)).toBeVisible();
  await page.getByRole("button", { name: "Continue with the other 1 title" }).click();
  await page.getByRole("button", { name: "Add 1 title" }).click();
  await expect(page.getByText("Done. 1 title in your vault.")).toBeVisible();

  const entries = await savedEntries(page, tag);
  expect(entries.map(({ mediaItem }) => mediaItem.title)).toEqual([title]);
});
