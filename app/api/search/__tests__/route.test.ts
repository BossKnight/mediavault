import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId, searchMedia, findEntries } = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  searchMedia: vi.fn(),
  findEntries: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { userMediaProgress: { findMany: findEntries } } }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));
vi.mock("@/lib/external-apis", () => ({ searchMedia }));

import { GET } from "@/app/api/search/route";
import { VerseDbLimitError } from "@/lib/external-apis/versedb";

const search = (params: Record<string, string>) =>
  GET(new Request(`http://localhost/api/search?${new URLSearchParams(params)}`));

beforeEach(() => {
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  searchMedia.mockReset().mockResolvedValue([{ title: "Alien" }]);
  findEntries.mockReset().mockResolvedValue([]);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/search", () => {
  it.each([
    ["movie", "MOVIE"],
    ["tv", "TV"],
    ["game", "GAME"],
    ["book", "BOOK"],
    ["comic", "COMIC"],
    ["Manga", "MANGA"],
  ])("searches %s titles", async (type, mediaType) => {
    const response = await search({ q: " Alien ", type });

    expect(await response.json()).toEqual({ results: [{ title: "Alien" }] });
    expect(searchMedia).toHaveBeenCalledWith("Alien", mediaType);
  });

  it("refuses a blank search and an unknown type", async () => {
    expect((await search({ q: "  ", type: "movie" })).status).toBe(400);
    expect((await search({ q: "Alien", type: "vinyl" })).status).toBe(400);
    expect(searchMedia).not.toHaveBeenCalled();
  });

  it("refuses signed-out users", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await search({ q: "Alien", type: "movie" })).status).toBe(401);
    expect(searchMedia).not.toHaveBeenCalled();
  });

  it("says when VerseDB's limit is reached", async () => {
    searchMedia.mockRejectedValue(new VerseDbLimitError(20 * 60));

    const response = await search({ q: "Saga", type: "comic" });

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: "Comic and manga lookups have reached VerseDB's limit. Wait about 20 minutes, then try again.",
    });
  });

  it("hides the details of a provider's failure", async () => {
    searchMedia.mockRejectedValue(new Error("secret detail"));

    const response = await search({ q: "Alien", type: "movie" });

    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret detail");
  });

  it("logs which type of search failed, but not what was searched for", async () => {
    const failure = new Error("no answer");
    searchMedia.mockRejectedValue(failure);

    await search({ q: "Alien", type: "book" });

    expect(console.error).toHaveBeenCalledExactlyOnceWith("BOOK search failed", failure);
  });
});
