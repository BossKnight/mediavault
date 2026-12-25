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

/**
 * Parses a list of season numbers (e.g. "1, 2, 6" or "1 2 6") into a sorted,
 * deduplicated array, leaving out anything that isn't a positive whole number.
 */
export function parseSeasonList(input: string): number[] {
  const seasons = input
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number)
    .filter((value) => Number.isInteger(value) && value > 0);
  return [...new Set(seasons)].sort((a, b) => a - b);
}

/**
 * Seasons for display, with runs collapsed: "Season 4", "Seasons 4–5",
 * "Seasons 1–3, 6", or "Complete series". Empty when there are none.
 */
export function describeSeasons(seasons: number[], completeSeries = false): string {
  if (completeSeries) return "Complete series";
  const sorted = [...new Set(seasons)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 1) return `Season ${sorted[0]}`;

  const runs: string[] = [];
  let start = sorted[0]!;
  let end = start;
  for (const season of [...sorted.slice(1), Number.NaN]) {
    if (season === end + 1) {
      end = season;
      continue;
    }
    runs.push(start === end ? `${start}` : `${start}–${end}`);
    start = end = season;
  }
  return `Seasons ${runs.join(", ")}`;
}
