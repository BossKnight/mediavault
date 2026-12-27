import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchMedia } from "@/lib/external-apis";
import { getOpenLibraryWork, lookupIsbn } from "@/lib/external-apis/openlibrary";
import { getRawgDetails, searchRawg } from "@/lib/external-apis/rawg";
import { findPersonPhoto, getTmdbDetails, getTmdbSeasons } from "@/lib/external-apis/tmdb";
import { lookupUpc } from "@/lib/external-apis/upcitemdb";

const LIMIT_MS = 10_000;
const ISBN = "9780306406157";

/** A provider that takes the request and never answers. */
function hang(init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });
}

/** AbortSignal.timeout runs on the real clock, so this one runs on the mocked clock. */
function timeoutOnMockedClock(delay: number): AbortSignal {
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException("The request timed out", "TimeoutError")), delay);
  return controller.signal;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(AbortSignal, "timeout").mockImplementation(timeoutOnMockedClock);
  vi.stubGlobal("fetch", (_url: string | URL, init?: RequestInit) => hang(init));
  for (const name of ["TMDB_API_KEY", "RAWG_API_KEY", "VERSEDB_API_KEY", "GOOGLE_BOOKS_API_KEY"]) {
    vi.stubEnv(name, "test-key");
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a provider that never answers", () => {
  it.each<[string, () => Promise<unknown>]>([
    ["TMDB search", () => searchMedia("Alien", "MOVIE")],
    ["TMDB details", () => getTmdbDetails("348", "MOVIE")],
    ["TMDB seasons", () => getTmdbSeasons("1396")],
    ["TMDB person", () => findPersonPhoto("nm0000244")],
    ["RAWG search", () => searchRawg("Halo")],
    ["RAWG details", () => getRawgDetails("1")],
    ["VerseDB search", () => searchMedia("Saga", "COMIC")],
    ["UPCitemdb", () => lookupUpc("024543617907")],
    ["Open Library search", () => searchMedia("Dune", "BOOK")],
    ["Open Library work", () => getOpenLibraryWork("OL1W")],
    ["Open Library ISBN", () => lookupIsbn(ISBN)],
  ])("is given up on after ten seconds (%s)", async (_name, lookUp) => {
    const onSettled = vi.fn();
    const outcome = lookUp().catch((error: Error) => error.name);
    void outcome.then(onSettled);

    await vi.advanceTimersByTimeAsync(LIMIT_MS - 1);
    expect(onSettled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(await outcome).toBe("TimeoutError");
  });

  it("doesn't cost a book the details that did arrive", async () => {
    const work = { title: "Dune", authors: [{ author: { key: "/authors/OL1A" } }] };
    vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) =>
      String(url).includes("/works/OL1W.json") ? Response.json(work) : hang(init),
    );

    const book = getOpenLibraryWork("OL1W");
    await vi.advanceTimersByTimeAsync(LIMIT_MS);

    expect(await book).toMatchObject({ title: "Dune" });
  });

  it("doesn't cost a scanned book what Open Library has when Google Books hangs", async () => {
    vi.stubGlobal("fetch", async (url: string | URL, init?: RequestInit) =>
      String(url).includes("/api/books") ? Response.json({ [`ISBN:${ISBN}`]: { title: "Dune" } }) : hang(init),
    );

    const book = lookupIsbn(ISBN);
    await vi.advanceTimersByTimeAsync(LIMIT_MS * 2);

    expect(await book).toMatchObject({ title: "Dune" });
  });
});
