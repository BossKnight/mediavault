import type { CatalogEntry } from "@/types/media";

/** Corrections to a book's details, as the API takes them. An empty list follows the automatic one. */
export interface BookCorrections {
  subtitleOverride: string | null;
  authorsOverride: string[];
  illustrators: string[];
  genresOverride: string[];
  subjectsOverride: string[];
}

export const isSameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

type BookSource = Pick<CatalogEntry, "shortGenres" | "illustrators"> & {
  mediaItem: Pick<CatalogEntry["mediaItem"], "subtitle" | "authors" | "genres">;
};

/** A book's own fields as the form edits them. Empty for everything else. */
export const readBookFields = ({ shortGenres = [], illustrators = [], mediaItem }: BookSource) => ({
  subtitle: mediaItem.subtitle ?? "",
  authors: mediaItem.authors ?? [],
  illustrators,
  shortGenres,
  subjects: mediaItem.genres,
});

type BookFields = ReturnType<typeof readBookFields>;

/** What the provider says, before any correction. */
export function automaticBookFields({ shortGenres, mediaItem, automaticDetails = {} }: CatalogEntry): BookFields {
  return readBookFields({
    shortGenres: automaticDetails.shortGenres ?? shortGenres,
    mediaItem: { ...mediaItem, ...automaticDetails },
  });
}

/** A field left blank, or matching the provider's, keeps following it. */
export function toBookCorrections(fields: BookFields, entry: CatalogEntry): BookCorrections {
  const automatic = automaticBookFields(entry);
  const correct = (list: "authors" | "shortGenres" | "subjects") =>
    isSameList(fields[list], automatic[list]) ? [] : fields[list];
  const subtitle = fields.subtitle.trim();
  return {
    subtitleOverride: subtitle === automatic.subtitle ? null : subtitle || null,
    authorsOverride: correct("authors"),
    illustrators: fields.illustrators,
    genresOverride: correct("shortGenres"),
    subjectsOverride: correct("subjects"),
  };
}
