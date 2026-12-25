import { canonicalPlatform } from "@/lib/platforms";
import { parseSeasonInput } from "@/lib/seasons";
import { PHYSICAL_FORMATS, type MediaType } from "@/types/media";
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

type Column = "title" | "type" | "format" | "year" | "edition" | "seasons" | "check";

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
  const spelledOut = value.replace(/(\d{1,2})\s*[-–]\s*(\d{1,2})/g, (_, first: string, last: string) =>
    Array.from({ length: Math.max(0, Number(last) - Number(first) + 1) }, (_unused, index) => Number(first) + index).join(","),
  );
  return { seasons: parseSeasonInput(spelledOut).seasons, completeSeries: false };
}

/** A combo pack ("Blu-Ray + DVD") counts as a copy in each format. */
function readCopies(fields: Partial<Record<Column, string>>, mediaType: MediaType): CopyFields[] {
  const edition = fields.edition || null;
  const seasons = mediaType === "TV" ? readSeasons(fields.seasons ?? "") : { seasons: [], completeSeries: false };
  const formats = (fields.format ?? "").split("+").map((format) => readFormat(format, mediaType)).filter(Boolean);
  if (formats.length > 0) return formats.map((format) => ({ format, edition, ...seasons }));
  const hasDetails = edition !== null || seasons.completeSeries || seasons.seasons.length > 0;
  return hasDetails ? [{ format: null, edition, ...seasons }] : [];
}

function readRow(fields: Partial<Record<Column, string>>, line: number, defaultType: MediaType): ImportRow | string {
  const { title = "", type = "", year = "", check = "" } = fields;
  if (!title) return "This line has no title.";
  if (title.length > MAX_TITLE_LENGTH) return `Keep each title under ${MAX_TITLE_LENGTH} characters.`;
  const mediaType = type ? MEDIA_TYPE_NAMES[type.toLowerCase()] : defaultType;
  if (!mediaType) return `“${type}” isn't a type. Use movie, TV show, game, book or comic.`;

  return {
    line,
    title,
    mediaType,
    year: /^\d{4}$/.test(year) ? Number(year) : null,
    copies: readCopies(fields, mediaType),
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
  const table = parseTable(text);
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
  return parsed;
}
