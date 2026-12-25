import type { CopyFields } from "@/lib/copies";
import { GAME_PLATFORM_ALIASES, canonicalPlatform } from "@/lib/platforms";
import type { MediaType } from "@/types/media";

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
  /\b(?:4k|uhd|ultra hd|blu-?\s?ray|dvd|vhs|wide\s?screen|full\s?screen|digital (?:hd|copy|code)|steelbook|(?:\d+(?:st|nd|rd|th) )?(?:special|collector'?s|limited|anniversary|ultimate|deluxe|extended|unrated)\b.*\bedition)\b/i;

const SEASON_WORDS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const SEASON_NOISE = new RegExp(
  `(?:\\bthe )?(?:\\bcomplete )?\\b(?:(?:${SEASON_WORDS.join("|")}) season|seasons? \\d|series \\d|complete series)\\b`,
  "i",
);

const platformNames = [...GAME_PLATFORM_ALIASES]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[|/]/g, "\\$&"));
// Some platforms are also ordinary words ("Switch", "Genesis"), so a name only
// counts where shops put it: after a dash or comma, in brackets, or after "for".
const GAME_PLATFORM = new RegExp(
  `(?:\\s[-–|]\\s|,\\s*|[([]|\\bfor )(?:sony |microsoft )?(${platformNames.join("|")})(?=\\s*(?:$|[)\\],/-]|edition|game|video))`,
  "i",
);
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

function readSeasons(name: string): Pick<CopyFields, "seasons" | "completeSeries"> {
  if (/\bcomplete series\b/i.test(name)) return { seasons: [], completeSeries: true };
  const number = Number(name.match(/\b(?:season|series) (\d{1,2})\b/i)?.[1] ?? 0);
  const word = SEASON_WORDS.findIndex((ordinal) => new RegExp(`\\b${ordinal} season\\b`, "i").test(name)) + 1;
  const season = number || word;
  return { seasons: season ? [season] : [], completeSeries: false };
}

function tidyTitle(title: string): string {
  return title
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s\-–:,+&/|([]+$/, "")
    .trim();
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

  if (mediaType === "GAME") {
    const pattern = GAME_PLATFORM.test(name) ? GAME_PLATFORM : ENDING_PLATFORM;
    const platform = name.match(pattern)?.[1];
    if (platform) details.formats = [canonicalPlatform(platform)];
    return { ...details, title: tidyTitle(cutAt(name, pattern)) || name };
  }

  if (mediaType === "MOVIE" || mediaType === "TV") {
    details.formats = readDiscs(name);
    const withoutSeason = mediaType === "TV" ? cutAt(name, SEASON_NOISE) : name;
    if (mediaType === "TV") Object.assign(details, readSeasons(name));
    return { ...details, title: tidyTitle(cutAt(withoutSeason, DISC_NOISE)) || name };
  }

  return { ...details, title: tidyTitle(name) || name };
}
