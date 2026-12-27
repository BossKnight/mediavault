import { canonicalPlatform } from "@/lib/platforms";
import { parseSeasonList } from "@/lib/seasons";
import { PHYSICAL_FORMATS, type MediaType } from "@/types/media";
import { parseVolumeList, parseVolumeTitle } from "@/lib/volumes";
import { parseTable } from "./parse-table";
import type { CopyFields } from "@/lib/copies";

/** Most titles one import takes, so checking its matches stays manageable. */
export const MAX_IMPORT_ROWS = 500;
const MAX_TITLE_LENGTH = 200;

/** One title from a list, as written there. */
export interface ImportRow {
  // Its line in the list, counting the heading.
  line: number;
  title: string;
  mediaType: MediaType;
  year: number | null;
  copies: CopyFields[];
  // The list's author wasn't sure they read this one right.
  isUnsure: boolean;
}

export interface ParsedList {
  rows: ImportRow[];
  // Lines that can't be used, and why.
  problems: { line: number; message: string }[];
}

type Column = "title" | "type" | "format" | "year" | "edition" | "seasons" | "volumes" | "check";

const COLUMN_NAMES: Record<string, Column> = {
  title: "title",
  name: "title",
  type: "type",
  "media type": "type",
  format: "format",
  platform: "format",
  year: "year",
  edition: "edition",
  season: "seasons",
  seasons: "seasons",
  volume: "volumes",
  volumes: "volumes",
  check: "check",
};

const MEDIA_TYPE_NAMES: Record<string, MediaType> = {
  movie: "MOVIE",
  movies: "MOVIE",
  film: "MOVIE",
  tv: "TV",
  "tv show": "TV",
  "tv shows": "TV",
  "tv series": "TV",
  game: "GAME",
  games: "GAME",
  "video game": "GAME",
  book: "BOOK",
  books: "BOOK",
  comic: "COMIC",
  comics: "COMIC",
  "graphic novel": "COMIC",
  manga: "MANGA",
};

// Discs are written many ways, and each spelling would become its own filter.
const DISC_FORMATS: Record<string, (typeof PHYSICAL_FORMATS)[number]> = {
  vhs: "VHS",
  dvd: "DVD",
  bluray: "Blu-Ray",
  bd: "Blu-Ray",
  "4k": "4K UHD",
  uhd: "4K UHD",
  "4kuhd": "4K UHD",
  "4kbluray": "4K UHD",
  "4kultrahd": "4K UHD",
};

const YES = new Set(["yes", "y", "true", "x", "1"]);
const WHOLE_SERIES = new Set(["all", "complete", "complete series"]);

function readFormat(value: string, mediaType: MediaType): string {
  if (mediaType === "MOVIE" || mediaType === "TV") {
    return DISC_FORMATS[value.toLowerCase().replace(/[\s-]/g, "")] ?? value.trim();
  }
  return canonicalPlatform(value);
}

function readSeasons(value: string): Pick<CopyFields, "seasons" | "completeSeries"> {
  if (WHOLE_SERIES.has(value.trim().toLowerCase())) return { seasons: [], completeSeries: true };
  // Lines with seasons that can't be read are reported before this.
  return { seasons: parseSeasonList(value) ?? [], completeSeries: false };
}

/** A combo pack ("Blu-Ray + DVD") counts as a copy in each format. */
function readCopies(fields: Partial<Record<Column, string>>, mediaType: MediaType): CopyFields[] {
  const edition = fields.edition || null;
  const seasons = mediaType === "TV" ? readSeasons(fields.seasons ?? "") : { seasons: [], completeSeries: false };
  const volumes = mediaType === "MANGA" ? { volumes: parseVolumeList(fields.volumes ?? "") ?? [] } : {};
  const formats = (fields.format ?? "").split("+").map((format) => readFormat(format, mediaType)).filter(Boolean);
  if (formats.length > 0) return formats.map((format) => ({ format, edition, ...seasons, ...volumes }));
  const hasDetails = edition !== null || seasons.completeSeries || seasons.seasons.length > 0 || volumes.volumes?.length;
  return hasDetails ? [{ format: null, edition, ...seasons, ...volumes }] : [];
}

/** A line for one volume, such as "Naruto, Vol. 12", counts as that volume of the series. */
function splitVolumeTitle(fields: Partial<Record<Column, string>>): Partial<Record<Column, string>> {
  const named = fields.volumes ? null : parseVolumeTitle(fields.title ?? "");
  return named ? { ...fields, title: named.series, volumes: String(named.volume) } : fields;
}

function readRow(fields: Partial<Record<Column, string>>, line: number, defaultType: MediaType): ImportRow | string {
  const { title = "", type = "", year = "", check = "" } = fields;
  if (!title) return "This line has no title.";
  if (title.length > MAX_TITLE_LENGTH) return `Keep each title under ${MAX_TITLE_LENGTH} characters.`;
  const mediaType = type ? MEDIA_TYPE_NAMES[type.toLowerCase()] : defaultType;
  if (!mediaType) return `“${type}” isn't a type. Use movie, TV show, game, book, comic or manga.`;
  if (mediaType === "MANGA" && !parseVolumeList(fields.volumes ?? "")) {
    return `“${fields.volumes}” isn't a list of volumes. Write it like 1-12, 14.`;
  }
  const seasons = (fields.seasons ?? "").trim();
  if (mediaType === "TV" && !WHOLE_SERIES.has(seasons.toLowerCase()) && !parseSeasonList(seasons)) {
    return `“${seasons}” isn't a list of seasons. Write it like 1-3, 5, or “all”.`;
  }
  // Spreadsheets sometimes add decimals to whole numbers.
  const [, readYear] = year.match(/^(\d{4})(?:\.0+)?$/) ?? [];
  if (year && !readYear) return `“${year}” isn't a year. Write it like 1994, or leave it blank.`;
  const details = mediaType === "MANGA" ? splitVolumeTitle(fields) : fields;

  return {
    line,
    title: details.title ?? title,
    mediaType,
    year: readYear ? Number(readYear) : null,
    copies: readCopies(details, mediaType),
    isUnsure: YES.has(check.toLowerCase()),
  };
}

/**
 * Reads a list of titles: either a table (CSV, or cells pasted from a
 * spreadsheet) whose first line names its columns, or just a title per line.
 * Rows without a type get `defaultType`.
 */
export function parseImportList(source: string, defaultType: MediaType): ParsedList {
  // Excel starts its CSV files with an invisible mark.
  const text = source.replace(/^\uFEFF/, "");
  const { lines: table, unclosedQuotes } = parseTable(text);
  const columns = (table[0]?.cells ?? []).map((cell) => COLUMN_NAMES[cell.toLowerCase()]);
  const isTable = columns.includes("title");
  const lines = isTable
    ? table.slice(1).map(({ line, cells }) => ({
        line,
        fields: Object.fromEntries(cells.flatMap((cell, index) => (columns[index] ? [[columns[index], cell]] : []))),
      }))
    : // Without a heading, a comma is part of the title.
      text.split(/\r?\n/).map((title, index) => ({ line: index + 1, fields: { title: title.trim() } }))
        .filter(({ fields }) => fields.title);

  const parsed: ParsedList = { rows: [], problems: [] };
  for (const { line, fields } of lines) {
    const row = readRow(fields, line, defaultType);
    if (typeof row === "string") parsed.problems.push({ line, message: row });
    else parsed.rows.push(row);
  }
  if (isTable) {
    const message = "A quote mark on this line never closes. Close it or take it out.";
    parsed.problems.push(...unclosedQuotes.map((line) => ({ line, message })));
    parsed.problems.sort((a, b) => a.line - b.line);
  }
  return parsed;
}
