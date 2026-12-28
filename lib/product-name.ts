import type { CopyFields } from "@/lib/copies";
import { GAME_PLATFORM_ALIASES, canonicalPlatform } from "@/lib/platforms";
import { platformName, type MediaType } from "@/types/media";

/** What a shop's name for a product says about the title and the copy. */
export interface ProductDetails {
  title: string;
  year: number | null;
  formats: string[];
  seasons: number[];
  completeSeries: boolean;
}

const DISC_NAMES: [RegExp, string][] = [
  // "4K Ultra HD Blu-ray" is one disc, not two.
  [/\b(?:4k|uhd|ultra hd)(?:[\s-]*(?:4k|uhd|ultra hd))*(?:[\s-]*blu-?\s?ray)?/i, "4K UHD"],
  [/\bblu-?\s?ray\b/i, "Blu-Ray"],
  [/\bdvd\b/i, "DVD"],
  [/\bvhs\b/i, "VHS"],
];

const DISC_NOISE =
  /\b(?:4k|uhd|ultra hd|blu-?\s?ray|dvd|vhs|wide\s?screen|full\s?screen|digital (?:hd|copy|code)|steelbook|(?:\d+(?:st|nd|rd|th) )?(?:special|collector'?s|limited|anniversary|ultimate|deluxe|extended|unrated)\b.*\bedition|\d+(?:st|nd|rd|th) anniversary)\b/i;

const GAME_NOISE = /\b(?:(?:standard|day one|launch) edition|platinum hits|greatest hits|player'?s choice)\b/i;

// Some sellers put the publisher first. A few titles start with one too, such as "Capcom vs. SNK".
const PUBLISHER =
  /^(?:warner home video|warner bros\.?|universal studios|20th century fox|activision|bethesda|capcom|electronic arts|konami|square enix|ubisoft) (?!vs\b|anthology|arcade|classics?\b|collection|fighting)/i;

// Names that no game's own title starts or ends with, except after "vs.".
const GAME_COMPANIES = [
  "2k games",
  "505 games",
  "activision",
  "bandai namco(?: entertainment| games)?",
  "bethesda(?: softworks)?",
  "capcom",
  "crave entertainment",
  "deep silver",
  "electronic arts",
  "gamemill(?: entertainment)?",
  "koei tecmo",
  "konami",
  "limited run games",
  "majesco(?: entertainment)?",
  "maximum games",
  "microids",
  "namco bandai(?: games)?",
  "nighthawk interactive",
  "nis america",
  "outright games",
  "rockstar games",
  "square enix",
  "take-two(?: interactive)?",
  "thq(?: nordic)?",
  "ubisoft",
  "warner bros\\.? games",
  "xseed(?: games)?",
].join("|");
const ENDING_COMPANY = new RegExp(`(?<!\\bvs\\.?)[\\s,–-]+(?:by )?(?:${GAME_COMPANIES})(?:,? (?:llc|inc|ltd))?\\.?$`, "i");
const LEADING_COMPANY = /^(?:maximum games|microids|505 games|gamemill entertainment|outright games|thq nordic) (?=\S)/i;

const SEASON_WORDS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const NUMBER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const SEASON_NUMBER = `(?:\\d{1,2}|${NUMBER_WORDS.join("|")})\\b`;
// "Season 1 - 2 Disc Set" is one season on two discs.
const NOT_A_COUNT = "(?![\\s-]*(?:dis[ck]s?|dvds|blu-?rays|episodes?|hours?|pack)\\b)";
const SEASON_LIST = new RegExp(
  `\\b(?:seasons?|series) (${SEASON_NUMBER}(?:\\s*(?:[-–&+]|,(?: ?(?:and\\b|&))?|\\b(?:and|to|through)\\b)\\s*${SEASON_NUMBER}${NOT_A_COUNT})*)`,
  "i",
);
const SEASON_NOISE = new RegExp(
  `(?:\\bthe )?(?:\\bcomplete )?\\b(?:(?:${SEASON_WORDS.join("|")}) season|(?:seasons?|series) (?:\\d|(?:${NUMBER_WORDS.join("|")})\\b)|complete (?:tv )?series)\\b`,
  "i",
);

const platformNames = [...GAME_PLATFORM_ALIASES]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[|/]/g, "\\$&"));
// Some platforms are also ordinary words ("Switch", "Genesis"), so a name only
// counts where shops put it: after a dash or comma, in brackets, or after "for".
const GAME_PLATFORM = new RegExp(
  `(?:\\s[-–|]\\s|,\\s*|[([]|\\bfor )(?:sony |microsoft |nintendo )?(${platformNames.join("|")})(?=\\s*(?:$|[)\\],/-]|edition|game|video))`,
  "i",
);
// Some games have a version made for one platform and named after it: "Minecraft: Wii U Edition".
const PLATFORM_EDITION = new RegExp(
  `^(.*?\\w.*?)[\\s:–-]+(new )?(?:sony |microsoft |nintendo )?(${platformNames.join("|")}) edition\\b`,
  "i",
);
// Outside such a name, these are never part of a title, so whatever follows them is the seller's own.
const CLEAR_PLATFORM_NAME = "playstation [1-5]|ps[1-5]|xbox (?:360|one|series [xs])|nintendo (?:switch(?: 2)?|3ds|ds|64)";
const CLEAR_PLATFORM = new RegExp(`\\s(?:sony |microsoft )?(${CLEAR_PLATFORM_NAME})\\b`, "i");
const LEADING_PLATFORM = new RegExp(`^(?:sony |microsoft )?(${CLEAR_PLATFORM_NAME})\\s+(?=\\S)`, "i");
const LEADING_BARCODE = /^\d{12,13}\s+(?=\S)/;
const ENDING_PLATFORM = /\s(?:sony |microsoft )?((?:playstation|ps|xbox|nintendo|wii)(?:\s?(?:\d|360|one|u|switch|64|3ds|ds|vita|series x))*)$/i;

/** Everything before the first match, unless the name starts with it. */
function cutAt(name: string, pattern: RegExp): string {
  const index = name.search(pattern);
  return index > 0 ? name.slice(0, index) : name;
}

function readDiscs(name: string): string[] {
  let rest = name;
  return DISC_NAMES.flatMap(([pattern, format]) => {
    if (!pattern.test(rest)) return [];
    rest = rest.replace(pattern, " ");
    return [format];
  });
}

/** "One & Two", "1, 2 and 3" or "1-3" as numbers. A number that doesn't go up belongs to something else. */
function readSeasonNumbers(list: string): number[] {
  const seasons: number[] = [];
  for (const [, joiner = "", written = ""] of list.matchAll(/([^\da-z]*(?:and|to|through)?[^\da-z]*)(\d+|[a-z]+)/gi)) {
    const word = NUMBER_WORDS.indexOf(written.toLowerCase());
    const season = word === -1 ? Number(written) : word + 1;
    const last = seasons.at(-1) ?? 0;
    if (!(season > last)) break;
    const isRange = last > 0 && /[-–]|to|through/i.test(joiner);
    for (let next = isRange ? last + 1 : season; next <= season; next += 1) seasons.push(next);
  }
  return seasons;
}

function readSeasons(name: string): Pick<CopyFields, "seasons" | "completeSeries"> {
  if (/\bcomplete (?:tv )?series\b/i.test(name)) return { seasons: [], completeSeries: true };
  const list = name.match(SEASON_LIST)?.[1];
  if (list) return { seasons: readSeasonNumbers(list), completeSeries: false };
  const season = SEASON_WORDS.findIndex((ordinal) => new RegExp(`\\b${ordinal} season\\b`, "i").test(name)) + 1;
  return { seasons: season ? [season] : [], completeSeries: false };
}

const withoutBrackets = (name: string) => name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim();

function tidyTitle(title: string): string {
  return withoutBrackets(title)
    .replace(PUBLISHER, "")
    .replace(/\s+/g, " ")
    .replace(/[\s\-–:,+&/|([]+$/, "")
    .trim();
}

/** Null when the name isn't of a version named after its platform. */
export function readPlatformEdition(name: string): Pick<ProductDetails, "title" | "formats"> | null {
  const [, ownTitle, isNew, platform] = withoutBrackets(name).match(PLATFORM_EDITION) ?? [];
  if (!ownTitle || !platform) return null;
  const format = canonicalPlatform(platform);
  const title = tidyTitle(ownTitle).replace(LEADING_COMPANY, "");
  // Catalogs spell the platform out: "PS3 Edition" is "PlayStation 3 Edition" there.
  return { title: `${title}: ${isNew ? "New " : ""}${platformName(format)} Edition`, formats: [format] };
}

function readGame(name: string): Pick<ProductDetails, "title" | "formats"> {
  const withoutBarcode = name.replace(LEADING_BARCODE, "");
  const edition = readPlatformEdition(withoutBarcode);
  if (edition) return edition;
  const leadingPlatform = withoutBarcode.match(LEADING_PLATFORM)?.[1];
  const rest = withoutBarcode.replace(LEADING_PLATFORM, "");
  const pattern = [GAME_PLATFORM, CLEAR_PLATFORM].find((candidate) => candidate.test(rest)) ?? ENDING_PLATFORM;
  const platform = leadingPlatform ?? rest.match(pattern)?.[1];
  const title = tidyTitle(cutAt(cutAt(rest, pattern), GAME_NOISE));
  return {
    title: tidyTitle(title.replace(LEADING_COMPANY, "").replace(ENDING_COMPANY, "")) || name,
    formats: platform ? [canonicalPlatform(platform)] : [],
  };
}

/**
 * Reads a product name such as "Alien (4K Ultra HD + Blu-ray) [1979]" or
 * "Halo 3 - Xbox 360". Title searches find nothing when the extras are left in.
 */
export function readProductName(name: string, mediaType: MediaType): ProductDetails {
  const bracketedYear = name.match(/[([]((?:19|20)\d{2})[)\]]/)?.[1];
  const details = {
    year: bracketedYear ? Number(bracketedYear) : null,
    formats: [] as string[],
    seasons: [] as number[],
    completeSeries: false,
  };

  if (mediaType === "GAME") return { ...details, ...readGame(name) };

  if (mediaType === "MOVIE" || mediaType === "TV") {
    details.formats = readDiscs(name);
    const plainName = withoutBrackets(name);
    const withoutSeason = mediaType === "TV" ? cutAt(plainName, SEASON_NOISE) : plainName;
    if (mediaType === "TV") Object.assign(details, readSeasons(name));
    return { ...details, title: tidyTitle(cutAt(withoutSeason, DISC_NOISE)) || name };
  }

  return { ...details, title: tidyTitle(name) || name };
}
