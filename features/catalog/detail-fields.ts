import type { CatalogEntry } from "@/types/media";

/** Corrections to a title's details, as the API takes them. Movies and TV shows take theirs from screen-fields.ts, and only games take all of these. */
export interface DetailCorrections {
  releaseDateOverride: string | null;
  developerOverride: string | null;
  publisherOverride: string | null;
  ageRatingOverride: string | null;
  genresOverride: string[];
  overviewOverride: string | null;
}

/** "Action, Role-playing" as a list, without blanks or repeats. */
function readGenres(text: string): string[] {
  const genres = text.split(",").flatMap((genre) => genre.trim() || []);
  const names = genres.map((genre) => genre.toLowerCase());
  return genres.filter((_genre, index) => names.indexOf(names[index]!) === index);
}

/** The details as the form shows them: every one as text. */
function toText(details: Omit<CatalogEntry["mediaItem"], "id">) {
  return {
    releaseDate: details.releaseDate?.slice(0, 10) ?? "",
    developer: details.creator ?? "",
    publisher: details.publisher ?? "",
    esrbRating: details.esrbRating ?? "",
    genres: details.genres.join(", "),
    overview: details.overview ?? "",
  };
}

export const readDetailFields = (entry: CatalogEntry) => toText(entry.mediaItem);

/** What the provider says, before any correction. */
export const automaticFields = ({ mediaItem, automaticDetails }: CatalogEntry) =>
  toText({ ...mediaItem, ...automaticDetails });

/** A detail left blank, or matching the provider's, keeps following it. */
export function toDetailCorrections(
  fields: ReturnType<typeof readDetailFields>,
  entry: CatalogEntry,
): DetailCorrections {
  const automatic = automaticFields(entry);
  const correct = (detail: keyof typeof automatic) => {
    const value = fields[detail].trim();
    return value === automatic[detail].trim() ? null : value || null;
  };
  return {
    releaseDateOverride: correct("releaseDate"),
    developerOverride: correct("developer"),
    publisherOverride: correct("publisher"),
    ageRatingOverride: correct("esrbRating"),
    genresOverride: readGenres(correct("genres") ?? ""),
    overviewOverride: correct("overview"),
  };
}
