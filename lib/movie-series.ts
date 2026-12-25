import type { MediaType } from "@/types/media";

export interface MovieSeries {
  name: string;
  // Spin-offs and crossovers follow the main films.
  isSpinOff: boolean;
}

// Where TMDB's grouping splits a series up, by its collection name in lower case.
const JOINED_COLLECTIONS: Record<string, MovieSeries> = {
  avp: { name: "Alien", isSpinOff: true },
  prometheus: { name: "Alien", isSpinOff: false },
  "alien: romulus": { name: "Alien", isSpinOff: false },
};

// Films of a series TMDB has no collection for, by TMDB id.
const CLOVERFIELD: MovieSeries = { name: "Cloverfield", isSpinOff: false };
const UNLISTED_FILMS: Record<string, MovieSeries> = {
  "7191": CLOVERFIELD, // Cloverfield
  "333371": CLOVERFIELD, // 10 Cloverfield Lane
  "384521": CLOVERFIELD, // The Cloverfield Paradox
};

const SPIN_OFF_SUFFIX = /\s*\(spin-offs?\)$/i;

/** TMDB's collection name without the word itself: "Alien Collection" is "Alien". */
export function collectionSeriesName(collectionName: string | null | undefined): string {
  return collectionName?.trim().replace(/\s+collection$/i, "") ?? "";
}

/** The series a movie belongs to by itself, before any correction by the user. */
export function automaticSeries(item: {
  mediaType: MediaType;
  externalId: string;
  seriesName: string | null;
}): MovieSeries | null {
  if (item.mediaType !== "MOVIE") return null;
  const unlisted = UNLISTED_FILMS[item.externalId];
  if (unlisted) return unlisted;
  if (!item.seriesName) return null;

  const joined = JOINED_COLLECTIONS[item.seriesName.toLowerCase()];
  if (joined) return joined;
  return {
    name: item.seriesName.replace(SPIN_OFF_SUFFIX, ""),
    isSpinOff: SPIN_OFF_SUFFIX.test(item.seriesName),
  };
}

/** The series to sort a movie under. An empty override takes it out of its series. */
export function effectiveSeries(
  item: Parameters<typeof automaticSeries>[0],
  seriesOverride: string | null,
): MovieSeries | null {
  if (item.mediaType !== "MOVIE" || seriesOverride === "") return null;
  return seriesOverride ? { name: seriesOverride, isSpinOff: false } : automaticSeries(item);
}
