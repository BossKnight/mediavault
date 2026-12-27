import { describeRuns } from "@/lib/number-runs";

// The most the copies API accepts as a season number.
const MAX_SEASON = 500;
const UNKNOWN_COUNT_CHOICES = 10;
const MAX_FIRST_CHOICES = 40;

/**
 * The season numbers to offer for a show: all of them when the count is known,
 * a first few when it's `null` or very long. `extra` offers that many more,
 * even past the count, since box sets don't always number seasons the way TMDB
 * does. Seasons in `chosen` are always offered.
 */
export function seasonChoices(seasonCount: number | null, extra: number, chosen: number[]) {
  const firstChoices = seasonCount === null ? UNKNOWN_COUNT_CHOICES : Math.min(seasonCount, MAX_FIRST_CHOICES);
  const lastInRun = Math.min(firstChoices + extra, MAX_SEASON);
  const run = Array.from({ length: lastInRun }, (_, index) => index + 1);
  return {
    choices: [...new Set([...run, ...chosen])].sort((a, b) => a - b),
    hasMore: lastInRun < MAX_SEASON,
  };
}

/** A list's seasons, such as "1-3, 5", "S1-S3" or "Season 1 & 2". Null when any part of it can't be read. */
export function parseSeasonList(input: string): number[] | null {
  const plain = input
    // Spreadsheets sometimes add decimals to whole numbers.
    .replace(/(\d)\.0+(?!\d)/g, "$1")
    .replace(/\bseasons?\b|\bs(?=\d)/gi, " ")
    .replace(/&|\+|\band\b/gi, ",")
    .replace(/\s*(?:[-–]|\bto\b)\s*/gi, "-");
  const seasons: number[] = [];
  for (const part of plain.split(/[,;\s]+/).filter(Boolean)) {
    const [, first, last = first] = part.match(/^(\d{1,3})(?:-(\d{1,3}))?$/) ?? [];
    // A range written backwards is more likely a misread number than a wish for no seasons.
    if (!first || Number(first) < 1 || Number(last) < Number(first) || Number(last) > MAX_SEASON) return null;
    for (let season = Number(first); season <= Number(last); season += 1) seasons.push(season);
  }
  return [...new Set(seasons)].sort((a, b) => a - b);
}

/**
 * Seasons for display, with runs collapsed: "Season 4", "Seasons 4–5",
 * "Seasons 1–3, 6", or "Complete series". Empty when there are none.
 */
export function describeSeasons(seasons: number[], completeSeries = false): string {
  if (completeSeries) return "Complete series";
  const runs = describeRuns(seasons);
  return runs && `${/^\d+$/.test(runs) ? "Season" : "Seasons"} ${runs}`;
}
