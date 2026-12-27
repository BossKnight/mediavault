import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import type { UnifiedSearchResult } from "@/types/media";
import type { Scan } from "@/types/scan";

/** A movie as a search would find it. Its id is new each time, so no earlier run has saved it. */
export function movie(title: string, year: number): UnifiedSearchResult {
  return {
    source: "TMDB",
    externalId: `test-${randomUUID()}`,
    mediaType: "MOVIE",
    title,
    releaseDate: `${year}-06-01`,
    coverUrl: null,
    overview: null,
    genres: [],
    creator: null,
  };
}

/** Answers title searches from `moviesByQuery`. Any other search finds nothing. */
export async function standInForSearch(page: Page, moviesByQuery: Record<string, UnifiedSearchResult[]>) {
  await page.route("**/api/search?*", (route) => {
    const query = new URL(route.request().url()).searchParams.get("q") ?? "";
    return route.fulfill({ json: { results: moviesByQuery[query] ?? [] } });
  });
}

/** Answers the lookup of a saved movie barcode with its shop name and the titles found for it. */
export async function standInForScanLookup(page: Page, found: Pick<Scan, "code" | "productName" | "results">) {
  await page.route("**/api/scans/*/lookup", (route) => {
    const id = new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
    const scan: Scan = { id, mediaType: "MOVIE", format: null, owned: [], ...found };
    return route.fulfill({ json: { scan } });
  });
}

/** Answers scan lookups the way the app does once the day's free lookups are gone. */
export async function standInForUsedUpLookups(page: Page) {
  await page.route("**/api/scans/*/lookup", (route) =>
    route.fulfill({ status: 429, json: { error: "Lookups have run out.", retryAfterSeconds: 24 * 60 * 60 } }),
  );
}
