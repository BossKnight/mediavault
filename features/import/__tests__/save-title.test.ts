import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { saveTitle } from "@/features/import/import-requests";
import { toScanItem } from "@/features/scan/scan-item";
import type { UnifiedSearchResult } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();
const sent = () => fetchMock.mock.calls.map(([url, init]) => ({ url, body: JSON.parse(String(init?.body)) }));

const naruto: UnifiedSearchResult = {
  source: "VERSEDB",
  externalId: "7",
  mediaType: "MANGA",
  title: "Naruto",
  releaseDate: null,
  coverUrl: null,
  overview: null,
  genres: [],
  creator: null,
};

const scan = (volumeNumber: number, results: UnifiedSearchResult[] = [{ ...naruto, volumeNumber }]) =>
  toScanItem({
    id: `scan-${volumeNumber}`,
    code: "9781421502410",
    mediaType: "MANGA",
    format: "Paperback",
    productName: null,
    results,
    owned: [],
  });

const alreadyThere = (entry = makeEntry("MANGA")) => Response.json({ error: "Already there", entry }, { status: 409 });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("scanned manga", () => {
  it("is ready to add with its volume, unless several series share the barcode or it's an adult title", () => {
    expect(scan(11)).toMatchObject({ status: "ready", row: { copies: [{ format: "Paperback", volumes: [11] }] } });
    expect(scan(1, [naruto, { ...naruto, externalId: "8" }])).toMatchObject({ status: "check" });
    expect(scan(1, [{ ...naruto, isAdult: true }])).toMatchObject({ status: "check" });
  });

  it("saves a whole shelf of one series as one copy", async () => {
    fetchMock.mockResolvedValue(Response.json({ entry: {} }, { status: 201 }));
    const copies = Array.from({ length: 72 }, (_, index) => scan(index + 1).row.copies).flat();

    expect(await saveTitle(naruto, copies)).toBe("added");

    expect(sent()[0]!.body.copies).toHaveLength(1);
    expect(sent()[0]!.body.copies[0].volumes).toHaveLength(72);
  });

  it("adds new volumes to a series that's already in the vault", async () => {
    const entry = makeEntry("MANGA", { copies: [copy({ format: "Paperback", volumes: [1] })] });
    fetchMock.mockResolvedValueOnce(alreadyThere(entry)).mockResolvedValue(Response.json({ entry }, { status: 201 }));

    expect(await saveTitle(naruto, scan(2).row.copies)).toBe("volumes-added");

    expect(sent()[1]).toMatchObject({ url: "/api/catalog/entry-1/copies", body: { copies: [{ volumes: [2] }] } });
  });

  it("changes nothing when the volume is already owned", async () => {
    fetchMock.mockResolvedValue(
      alreadyThere(makeEntry("MANGA", { copies: [copy({ format: "Paperback", volumes: [1, 2] })] })),
    );

    expect(await saveTitle(naruto, scan(2).row.copies)).toBe("already-there");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("a scanned book that was added by title", () => {
  it("reports a saved barcode, not a second copy, when no copy was recorded", async () => {
    const book: UnifiedSearchResult = { ...naruto, source: "OPENLIBRARY", mediaType: "BOOK", title: "Dracula" };
    const scanned = copy({ barcode: "9781435159570" });
    fetchMock
      .mockResolvedValueOnce(alreadyThere(makeEntry("BOOK", { copies: [] })))
      .mockResolvedValue(Response.json({ entry: makeEntry("BOOK", { copies: [scanned] }) }, { status: 201 }));

    expect(await saveTitle(book, [scanned])).toBe("barcode-saved");

    expect(sent()[1]).toMatchObject({ url: "/api/catalog/entry-1/copies", body: { matchScans: true } });
  });
});
