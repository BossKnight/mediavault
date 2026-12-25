import type { TitleSeries } from "@/lib/movie-series";

// TMDB splits Godzilla into a collection per era and leaves some films out.
// Release order already puts the Japanese eras in order, so the films only
// need splitting by region.
const JAPANESE: TitleSeries = { name: "Godzilla", followsMainFilms: false };
const AMERICAN: TitleSeries = { name: "Godzilla", followsMainFilms: true };

/** Stored as the series of an American film, in place of TMDB's collection. */
const AMERICAN_NAME = "Godzilla (American)";
// TMDB's plain "Godzilla Collection" holds the American films from 2014 on.
const AMERICAN_COLLECTIONS = ["godzilla", AMERICAN_NAME.toLowerCase()];
// American films that neither the collection nor the title gives away, by TMDB id.
const AMERICAN_FILM_IDS = [
  "929", // Godzilla (1998), saved without a collection before the language was looked at
  "293167", // Kong: Skull Island, which shares its world with the films from 2014 on
];

const GODZILLA_WORD = /\bgodzilla\b/i;
const GODZILLA_NAME = /^godzilla\b/i;
const REGION_OR_ERA = /^godzilla\s*\((.+)\)$/i;
const AMERICAN_LABEL = /^(?:us|usa|u\.s\.|american?)$/i;

/** The series to store for an American film with Godzilla in its title, or null for any other. */
export function americanGodzillaName(title: string | undefined, originalLanguage: string | undefined): string | null {
  return originalLanguage === "en" && GODZILLA_WORD.test(title ?? "") ? AMERICAN_NAME : null;
}

/** Where a movie sits among the Godzilla films, or null when it isn't one. */
export function automaticGodzillaSeries(item: {
  title: string;
  externalId: string;
  seriesName: string | null;
}): TitleSeries | null {
  const seriesName = item.seriesName ?? "";
  if (AMERICAN_COLLECTIONS.includes(seriesName.toLowerCase()) || AMERICAN_FILM_IDS.includes(item.externalId)) {
    return AMERICAN;
  }
  // Several Japanese films don't name Godzilla in the title, but their collection does.
  return GODZILLA_WORD.test(item.title) || GODZILLA_NAME.test(seriesName) ? JAPANESE : null;
}

/** Reads a series the user typed, such as "Godzilla (US)" or "Godzilla (Reiwa)". */
export function typedGodzillaSeries(seriesName: string): TitleSeries | null {
  const label = seriesName.trim().match(REGION_OR_ERA)?.[1];
  if (!label) return null;
  return AMERICAN_LABEL.test(label.trim()) ? AMERICAN : JAPANESE;
}
