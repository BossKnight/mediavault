import { describeRuns, sortedUnique } from "@/lib/number-runs";

/** The highest volume number a copy can hold. */
export const MAX_VOLUME = 999;
const UNKNOWN_CHOICES = 10;

const numbersFrom = (first: number, last: number) =>
  Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);

/**
 * The volumes to offer for a series: the released ones, or a first few when
 * they're `null` (unknown). `extra` offers that many past the last, since a new
 * volume can reach the shelf before the catalog. Volumes in `chosen` are always
 * offered.
 */
export function volumeChoices(released: number[] | null, extra: number, chosen: number[]) {
  const known = released?.length ? released : numbersFrom(1, UNKNOWN_CHOICES);
  const lastKnown = Math.max(...known);
  const last = Math.min(lastKnown + extra, MAX_VOLUME);
  return {
    choices: [...new Set([...known, ...numbersFrom(lastKnown + 1, last), ...chosen])].sort((a, b) => a - b),
    hasMore: last < MAX_VOLUME,
  };
}

/** Every manga volume held by any copy. */
export const ownedVolumes = (copies: { volumes?: number[] }[]) =>
  sortedUnique(copies.flatMap((copy) => copy.volumes ?? []));

/** Every offered volume between two, whichever was picked first. */
export function volumesBetween(choices: number[], start: number, end: number): number[] {
  return choices.filter((volume) => volume >= Math.min(start, end) && volume <= Math.max(start, end));
}

/** "Volume 4" or "Volumes 1–3, 6". Empty when there are none. */
export function describeVolumes(volumes: number[] = []): string {
  const runs = describeRuns(volumes);
  return runs && `${/^\d+$/.test(runs) ? "Volume" : "Volumes"} ${runs}`;
}

/** Reads a list such as "1-12, 14". Null when any part of it isn't a volume or a range. */
export function parseVolumeList(input: string): number[] | null {
  const parts = input.replace(/\s*[-–]\s*/g, "-").split(/[,;\s]+/).filter(Boolean);
  const volumes: number[] = [];
  for (const part of parts) {
    const match = part.match(/^(\d{1,3})(?:-(\d{1,3}))?$/);
    if (!match) return null;
    const first = Number(match[1]);
    const last = Number(match[2] ?? first);
    if (last < first) return null;
    volumes.push(...numbersFrom(first, last));
  }
  return sortedUnique(volumes);
}

/** Splits "Naruto 12" into its series and volume. The number can belong to the name instead, as in "Mob Psycho 100". */
export function parseTrailingNumber(title: string): { series: string; volume: number } | null {
  const [, series, volume] = title.trim().match(/^(.*?\p{L}.*?)[\s,#]+(\d{1,3})$/u) ?? [];
  return series && volume ? { series, volume: Number(volume) } : null;
}

/** Splits "Naruto, Vol. 12: The Great Flight" into its series and volume. Null when it names no volume. */
export function parseVolumeTitle(title: string): { series: string; volume: number } | null {
  const [, series, volume] = title.match(/^(.*?\S)[\s,:(-]+vol(?:ume)?s?\.?\s*(\d{1,3})(?![\d.]*\d)/i) ?? [];
  return series && volume ? { series: series.replace(/[\s,:(-]+$/, ""), volume: Number(volume) } : null;
}
