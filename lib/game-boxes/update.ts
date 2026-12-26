import type { Prisma } from "@prisma/client";
import { copiesSummary, legacyCopies } from "@/lib/copies";
import { readBoxCatalog } from "@/lib/game-boxes/box-catalog";
import { fetchImageSize } from "@/lib/game-boxes/image-size";
import { type GameIndex, indexGames, matchGame } from "@/lib/game-boxes/match-game";
import { catalogPlatformName } from "@/lib/game-boxes/platforms";
import { platformBoxShape } from "@/lib/game-boxes/shapes";
import { boxRegions } from "@/lib/game-boxes/regions";
import { canonicalPlatform } from "@/lib/platforms";
import { prisma } from "@/lib/prisma";
import { runPool } from "@/lib/run-pool";

// Leaves a scheduled run's five minutes room to save its work.
const TIME_LIMIT_MS = 4 * 60 * 1000;
const DOWNLOADS_AT_ONCE = 8;
// The most boxes to offer for one game and platform.
const MAX_BOXES = 12;
const SUNDAY = 0;
// Scans are cropped by hand, so a real box can be this far from its platform's usual shape.
const SHAPE_TOLERANCE = 0.15;

export interface BoxUpdateSummary {
  // Whether the catalog was read. It's only needed for new or changed games, and weekly for new scans.
  catalogRead: boolean;
  // A game owned on two platforms counts twice.
  wanted: number;
  matched: number;
  measured: number;
}

const entrySelect = {
  id: true,
  titleOverride: true,
  ownership: true,
  wantedFormat: true,
  platforms: true,
  platform: true,
  ownedSeasons: true,
  completeSeries: true,
  copies: { select: { format: true, edition: true, seasons: true, completeSeries: true } },
  mediaItem: { select: { title: true, releaseDate: true, externalId: true } },
} satisfies Prisma.UserMediaProgressSelect;
type Entry = Prisma.UserMediaProgressGetPayload<{ select: typeof entrySelect }>;

interface WantedGame {
  progressId: string;
  platform: string;
  titles: string[];
  year: number | null;
  regions: readonly string[];
}

/** Every platform an entry is owned on, or the one it's wanted for. */
function entryPlatforms(entry: Entry): string[] {
  if (entry.ownership === "WISHLIST") return entry.wantedFormat ? [canonicalPlatform(entry.wantedFormat)] : [];
  const copies = entry.copies.length > 0 ? entry.copies : legacyCopies(entry, "GAME").copies;
  return copiesSummary(copies).platforms;
}

function toWantedGames(entry: Entry): WantedGame[] {
  const { title, releaseDate, externalId } = entry.mediaItem;
  return entryPlatforms(entry).map((platform) => ({
    progressId: entry.id,
    platform,
    titles: [title, ...(entry.titleOverride ? [entry.titleOverride] : [])],
    year: releaseDate?.getUTCFullYear() ?? null,
    regions: boxRegions(platform, title, externalId.endsWith(":japan")),
  }));
}

/** Items added by hand are left as the user made them. */
async function loadWantedGames(): Promise<WantedGame[]> {
  const entries = await prisma.userMediaProgress.findMany({
    where: { mediaItem: { mediaType: "GAME", source: { not: "MANUAL" } } },
    select: entrySelect,
  });
  return entries.flatMap(toWantedGames);
}

/** The catalog is a big download, so days when nothing changed go without it. */
async function isCatalogDue(now: Date): Promise<boolean> {
  if (now.getUTCDay() === SUNDAY) return true;
  const lastRead = await prisma.jobRun.findFirst({
    where: { job: "boxes", succeeded: true, summary: { path: ["catalogRead"], equals: true } },
    orderBy: { startedAt: "desc" },
    select: { startedAt: true },
  });
  if (!lastRead) return true;
  const changed = await prisma.userMediaProgress.count({
    where: { mediaItem: { mediaType: "GAME" }, updatedAt: { gte: lastRead.startedAt } },
  });
  return changed > 0;
}

type NewBox = Prisma.GameBoxCreateManyInput;

function findBoxes(game: WantedGame, listed: GameIndex): NewBox[] {
  const match = matchGame(listed, game);
  if (!match) return [];
  const rank = ({ region }: { region: string }) => {
    const index = game.regions.indexOf(region);
    return index === -1 ? game.regions.length : index;
  };
  const urls = new Set<string>();
  return match.fronts
    .toSorted((a, b) => rank(a) - rank(b))
    .filter(({ url }) => !urls.has(url) && urls.add(url))
    .slice(0, MAX_BOXES)
    .map(({ url, region }, position) => ({ progressId: game.progressId, platform: game.platform, url, region, position }));
}

const boxKey = ({ progressId, platform, url }: Pick<NewBox, "progressId" | "platform" | "url">) =>
  JSON.stringify([progressId, platform, url]);

/** Makes the stored boxes the ones found, keeping what's known about those already there. */
async function saveBoxes(found: NewBox[]): Promise<void> {
  const stored = await prisma.gameBox.findMany();
  const storedByKey = new Map(stored.map((box) => [boxKey(box), box]));
  const foundKeys = new Set(found.map(boxKey));

  const added = found.filter((box) => !storedByKey.has(boxKey(box)));
  const gone = stored.filter((box) => !box.isChosen && !foundKeys.has(boxKey(box)));
  const moved = found.flatMap((box) => {
    const current = storedByKey.get(boxKey(box));
    const isSame = !current || (current.position === box.position && current.region === box.region);
    return isSame ? [] : [{ id: current.id, position: box.position, region: box.region }];
  });
  await prisma.gameBox.deleteMany({ where: { id: { in: gone.map(({ id }) => id) } } });
  // An entry can be removed while the catalog downloads, and its boxes with it.
  const entries = await prisma.userMediaProgress.findMany({
    where: { id: { in: [...new Set(added.map(({ progressId }) => progressId))] } },
    select: { id: true },
  });
  const entryIds = new Set(entries.map(({ id }) => id));
  await prisma.gameBox.createMany({
    data: added.filter(({ progressId }) => entryIds.has(progressId)),
    skipDuplicates: true,
  });
  await runPool(moved, DOWNLOADS_AT_ONCE, async ({ id, ...place }) => {
    await prisma.gameBox.updateMany({ where: { id }, data: place });
  });
}

async function readCatalogFor(games: WantedGame[]): Promise<{ matched: number }> {
  const names = new Set(games.flatMap(({ platform }) => catalogPlatformName(platform) ?? []));
  const byPlatform = Map.groupBy(await readBoxCatalog(names), ({ platform }) => platform);
  const indexes = new Map([...byPlatform].map(([name, listed]) => [name, indexGames(listed)]));
  const found = games.map((game) => {
    const index = indexes.get(catalogPlatformName(game.platform) ?? "");
    return index ? findBoxes(game, index) : [];
  });
  await saveBoxes(found.flat());
  return { matched: found.filter((boxes) => boxes.length > 0).length };
}

/** Learns the size of boxes that don't have one yet, best first, until time runs out. The next run does the rest. */
async function measureBoxes(stopAt: number): Promise<number> {
  const unmeasured = await prisma.gameBox.findMany({
    where: { width: null },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, url: true },
  });
  let measured = 0;
  await runPool(unmeasured, DOWNLOADS_AT_ONCE, async ({ id, url }) => {
    if (Date.now() >= stopAt) return;
    const size = await fetchImageSize(url).catch((error: unknown) => {
      console.warn("Couldn't measure a game box", error);
      return null;
    });
    if (!size) return;
    await prisma.gameBox.updateMany({ where: { id }, data: size });
    measured += 1;
  });
  return measured;
}

type StoredBox = Prisma.GameBoxGetPayload<object>;

/** App icons are sometimes filed as boxes, and their shape gives them away. */
function hasUsualShape({ platform, width, height }: StoredBox): boolean {
  const usual = platformBoxShape(platform);
  if (!usual || !width || !height) return true;
  return Math.abs(width / height / usual - 1) <= SHAPE_TOLERANCE;
}

/** Shows each platform's best box from the right region. A box from elsewhere is only offered as a choice. */
async function pickDefaults(games: WantedGame[]): Promise<void> {
  const boxes = await prisma.gameBox.findMany({ orderBy: { position: "asc" } });
  const byGame = Map.groupBy(boxes, ({ progressId, platform }) => JSON.stringify([progressId, platform]));
  const defaults = games.flatMap(({ progressId, platform, regions }) => {
    const local = (byGame.get(JSON.stringify([progressId, platform])) ?? []).filter((box) => regions.includes(box.region));
    return local.find(hasUsualShape) ?? local[0] ?? [];
  });
  const defaultIds = new Set(defaults.map(({ id }) => id));
  const idsWhere = (test: (box: StoredBox) => boolean) => ({ id: { in: boxes.filter(test).map(({ id }) => id) } });
  await prisma.$transaction([
    prisma.gameBox.updateMany({
      where: idsWhere(({ id, isDefault }) => isDefault && !defaultIds.has(id)),
      data: { isDefault: false },
    }),
    prisma.gameBox.updateMany({
      where: idsWhere(({ id, isDefault }) => !isDefault && defaultIds.has(id)),
      data: { isDefault: true },
    }),
  ]);
}

/** Finds the real box for each platform every game is owned on or wanted for. */
export async function updateGameBoxes(now = new Date()): Promise<BoxUpdateSummary> {
  const stopAt = Date.now() + TIME_LIMIT_MS;
  const games = await loadWantedGames();
  const summary: BoxUpdateSummary = { catalogRead: false, wanted: games.length, matched: 0, measured: 0 };
  if (games.length === 0) return summary;

  if (await isCatalogDue(now)) {
    summary.catalogRead = true;
    summary.matched = (await readCatalogFor(games)).matched;
  }
  summary.measured = await measureBoxes(stopAt);
  await pickDefaults(games);
  return summary;
}
