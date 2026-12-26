import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toCatalogEntry } from "@/lib/catalog";
import { updateGameBoxes } from "@/lib/game-boxes/update";
import { chooseBoxesData, loadBoxChoices } from "@/lib/game-boxes/choices";
import { catalogZip, jpegBytes, type ListedGame } from "@/lib/game-boxes/test-files";
import { recordJobRun } from "@/lib/job-runs";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { prisma } from "@/lib/prisma";

const MONDAY = new Date("2026-12-28T14:00:00Z");
const SUNDAY = new Date("2026-12-27T14:00:00Z");
const N64 = "Nintendo 64";

let listed: ListedGame[];
let catalogReads: number;
let sizes: Record<string, [width: number, height: number]>;

async function addGame(title: string, formats: string[], source: "RAWG" | "MANUAL" = "RAWG") {
  const user = await prisma.user.upsert({
    where: { email: "collector@example.com" },
    update: {},
    create: { email: "collector@example.com", passwordHash: "unused" },
  });
  return prisma.userMediaProgress.create({
    data: {
      user: { connect: { id: user.id } },
      ownership: "OWNED",
      mediaItem: { create: { source, externalId: title, mediaType: "GAME", title } },
      copies: { create: formats.map((format) => ({ format })) },
    },
  });
}

async function shownBoxes(entry: { id: string; userId: string }) {
  return toCatalogEntry((await loadOwnedEntry(entry.id, entry.userId))!).boxes;
}

const scan = (fileName: string) => `https://images.launchbox-app.com/${fileName}`;

beforeEach(() => {
  listed = [{ name: "Mario Golf", platform: N64, fronts: [["japan.jpg", "Japan"], ["icon.jpg", "North America"], ["box.jpg", "North America"]] }];
  sizes = { "icon.jpg": [500, 500] };
  catalogReads = 0;
  vi.stubGlobal("fetch", async (address: string) => {
    const url = new URL(address);
    if (url.hostname === "gamesdb.launchbox-app.com") {
      catalogReads += 1;
      return new Response(catalogZip(listed));
    }
    const [width, height] = sizes[url.pathname.slice(1)] ?? [1400, 1000];
    return new Response(new Uint8Array(jpegBytes(width, height)));
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("updateGameBoxes", () => {
  it("shows the local box with its platform's shape", async () => {
    const entry = await addGame("Mario Golf", ["N64"]);

    const summary = await updateGameBoxes(MONDAY);

    expect(summary).toEqual({ catalogRead: true, wanted: 1, matched: 1, measured: 3 });
    expect(await shownBoxes(entry)).toEqual([{ platform: "N64", url: scan("box.jpg"), shape: 1.4 }]);
  });

  it("only offers a box from another region", async () => {
    listed = [{ name: "Mario Golf", platform: N64, fronts: [["japan.jpg", "Japan"]] }];
    const entry = await addGame("Mario Golf", ["N64"]);

    await updateGameBoxes(MONDAY);

    expect(await shownBoxes(entry)).toEqual([]);
    const choices = await loadBoxChoices(toCatalogEntry((await loadOwnedEntry(entry.id, entry.userId))!), ["N64"]);
    expect(choices[0]?.boxes).toMatchObject([{ url: scan("japan.jpg"), region: "Japan", isShown: false }]);
  });

  it("keeps the user's choice, even once the scan is no longer listed", async () => {
    const entry = await addGame("Mario Golf", ["N64"]);
    await updateGameBoxes(MONDAY);
    const japanese = await prisma.gameBox.findFirstOrThrow({ where: { region: "Japan" } });
    await prisma.userMediaProgress.update({
      where: { id: entry.id },
      data: (await chooseBoxesData(entry.id, [japanese.id]))!,
    });
    listed = [{ name: "Mario Golf", platform: N64, fronts: [["box.jpg", "North America"]] }];

    await updateGameBoxes(SUNDAY);

    expect((await shownBoxes(entry))?.[0]?.url).toBe(scan("japan.jpg"));
    expect(await prisma.gameBox.count()).toBe(2);
  });

  it("downloads the catalog again only for changed games and on Sundays", async () => {
    const entry = await addGame("Mario Golf", ["N64"]);
    await recordJobRun("boxes", () => updateGameBoxes(MONDAY));

    expect((await updateGameBoxes(MONDAY)).catalogRead).toBe(false);
    expect((await updateGameBoxes(SUNDAY)).catalogRead).toBe(true);
    await prisma.userMediaProgress.update({ where: { id: entry.id }, data: { rating: 5 } });
    expect((await updateGameBoxes(MONDAY)).catalogRead).toBe(true);
    expect(catalogReads).toBe(3);
  });

  it("leaves items added by hand alone", async () => {
    await addGame("Mario Golf", ["N64"], "MANUAL");

    expect(await updateGameBoxes(MONDAY)).toMatchObject({ catalogRead: false, wanted: 0 });
  });
});

describe("chooseBoxesData", () => {
  it("refuses another entry's box, and two for one platform", async () => {
    const golf = await addGame("Mario Golf", ["N64"]);
    const other = await addGame("Mario Tennis", ["N64"]);
    await updateGameBoxes(MONDAY);
    const boxIds = (await prisma.gameBox.findMany({ where: { progressId: golf.id } })).map(({ id }) => id);

    expect(await chooseBoxesData(other.id, boxIds.slice(0, 1))).toBeNull();
    expect(await chooseBoxesData(golf.id, boxIds.slice(0, 2))).toBeNull();
    expect(await chooseBoxesData(golf.id, [])).toEqual({});
  });
});
