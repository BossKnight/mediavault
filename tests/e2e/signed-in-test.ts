import { randomInt, randomUUID } from "node:crypto";
import { test as base, type Page, type Response } from "@playwright/test";
import type { CatalogEntry } from "@/types/media";

interface VaultFixtures {
  // Goes in every title a test makes up, so its titles can be found again and removed.
  tag: string;
  removesWhatItAdds: void;
}

/** The vault's titles with `tag` in their name, as the server has them. */
export async function savedEntries(page: Page, tag: string): Promise<CatalogEntry[]> {
  const response = await page.request.get("/api/catalog", { params: { q: tag } });
  return ((await response.json()) as { entries: CatalogEntry[] }).entries;
}

/** A movie barcode nobody has scanned: 12 random digits and the check digit they call for. */
export function newBarcode(): string {
  const digits = `5${String(randomInt(1e11)).padStart(11, "0")}`;
  const sum = [...digits].reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);
  return digits + ((10 - (sum % 10)) % 10);
}

const isScanSave = (response: Response) =>
  response.url().endsWith("/api/scans") && response.request().method() === "POST";

/** For tests that start signed in. Afterwards it removes the scans and titles they saved, even when they fail. */
export const test = base.extend<VaultFixtures>({
  tag: async ({}, provide) => provide(randomUUID().slice(0, 8)),

  removesWhatItAdds: [
    async ({ page, tag }, provide) => {
      const scanIds: Promise<string | undefined>[] = [];
      page.on("response", (response) => {
        if (!isScanSave(response)) return;
        // A page that reloads or closes can take the answer with it.
        scanIds.push(response.json().then((saved: { scan?: { id: string } }) => saved.scan?.id, () => undefined));
      });

      await provide();

      for (const id of await Promise.all(scanIds)) if (id) await page.request.delete(`/api/scans/${id}`);
      for (const { id } of await savedEntries(page, tag)) await page.request.delete(`/api/catalog/${id}`);
    },
    { auto: true },
  ],
});
