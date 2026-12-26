import { afterEach, describe, expect, it, vi } from "vitest";
import { readBoxCatalog } from "@/lib/game-boxes/box-catalog";
import { catalogZip } from "@/lib/game-boxes/test-files";

const N64 = "Nintendo 64";
const answer = (response: Response) => vi.stubGlobal("fetch", async () => response);

afterEach(() => vi.unstubAllGlobals());

describe("readBoxCatalog", () => {
  it("lists a platform's games with their other names and box fronts", async () => {
    answer(
      new Response(
        catalogZip([
          {
            name: "Mario &amp; Friends",
            platform: N64,
            year: 1999,
            otherName: "Mario Tomodachi",
            fronts: [["front.jpg", "North America"], ["r2_new.png", "Japan"]],
          },
          { name: "Halo", platform: "Microsoft Xbox" },
        ]),
      ),
    );

    const games = await readBoxCatalog(new Set([N64]));

    expect(games[0]).toEqual({
      name: "Mario & Friends",
      otherNames: ["Mario Tomodachi"],
      platform: N64,
      year: 1999,
      fronts: [
        { url: "https://images.launchbox-app.com/front.jpg", region: "North America" },
        { url: "https://gamesdb-images.launchbox-app.com/r2_new.png", region: "Japan" },
      ],
    });
    expect(games.some(({ name }) => name === "Halo")).toBe(false);
  });

  it.each([
    ["the download fails", () => new Response("Busy", { status: 503 }), "status 503"],
    ["the zip starts with another file", () => new Response(catalogZip([], 1000, "Other.xml")), "doesn't start with"],
    ["the download is cut short", () => new Response(catalogZip([]).slice(0, 20)), "ended early"],
    ["it lists too few games to be whole", () => new Response(catalogZip([], 5)), "only 5 games"],
  ])("throws when %s", async (_case, response, message) => {
    answer(response());

    await expect(readBoxCatalog(new Set([N64]))).rejects.toThrow(message);
  });
});
