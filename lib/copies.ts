import { identifiesCopy } from "@/lib/barcode-input";
import { sortedUnique } from "@/lib/number-runs";
import { normalizePlatforms, storedPlatforms } from "@/lib/platforms";
import { ownedVolumes } from "@/lib/volumes";
import type { BookPrinting, GameCopyDetails, MediaType } from "@/types/media";

/** A copy's own fields, as stored (lib/catalog.ts adds the id). */
export interface CopyFields extends Partial<BookPrinting>, Partial<GameCopyDetails> {
  format: string | null;
  edition: string | null;
  seasons: number[];
  completeSeries: boolean;
  // Manga only.
  volumes?: number[];
  // Comics only: null for the standard cover, and no picture when the name was typed.
  variantName?: string | null;
  variantCoverUrl?: string | null;
  variantLetter?: string | null;
  // What it was scanned by, or for a game, what was typed.
  barcode?: string | null;
}

/** The ids of an entry's stored copies. One saved before copies existed has none. */
export const storedCopyIds = (copies: { id: string | null }[]): string[] =>
  copies.flatMap(({ id }) => (id ? [id] : []));

/** What a copy says about its printing, with null or nothing for whatever it doesn't. */
export const printingOf = (copy: Partial<BookPrinting>): BookPrinting => ({
  publisher: copy.publisher ?? null,
  pageCount: copy.pageCount ?? null,
  publicationDate: copy.publicationDate ?? null,
  country: copy.country ?? null,
  language: copy.language ?? null,
  translators: copy.translators ?? [],
});

export const isSamePrinting = (a: BookPrinting, b: BookPrinting) =>
  a.publisher === b.publisher &&
  a.pageCount === b.pageCount &&
  a.publicationDate === b.publicationDate &&
  a.country === b.country &&
  a.language === b.language &&
  a.translators.join("\n") === b.translators.join("\n");

/**
 * Tidies copies for a title: volumes only apply to manga and seasons to TV ("complete series"
 * means every season, so no list with it), and copies with nothing
 * recorded at all are dropped, so a blank row in a form saves nothing.
 */
export function cleanCopies(copies: CopyFields[], mediaType: MediaType): CopyFields[] {
  return copies
    .map((copy) => {
      const isTv = mediaType === "TV";
      const printing: Partial<BookPrinting> = mediaType === "BOOK" ? printingOf(copy) : {};
      const { variantName = null, variantCoverUrl = null, variantLetter = null } = copy;
      const { pageCount, language } = printingOf(copy);
      const comicDetails =
        mediaType === "COMIC"
          ? { variantName, variantCoverUrl: variantName && variantCoverUrl, variantLetter, pageCount, language }
          : {};
      const mangaDetails = mediaType === "MANGA" ? { volumes: sortedUnique(copy.volumes ?? []), language } : {};
      const { completeness = null, hasBox = false, hasManual = false, region = null } = copy;
      const gameDetails = mediaType === "GAME" ? { completeness, hasBox, hasManual, region } : {};
      const completeSeries = isTv && copy.completeSeries;
      const barcode = copy.barcode && identifiesCopy(copy.barcode, mediaType) ? { barcode: copy.barcode } : {};
      return {
        format: copy.format,
        edition: copy.edition,
        seasons: isTv && !completeSeries ? sortedUnique(copy.seasons) : [],
        completeSeries,
        ...mangaDetails,
        ...printing,
        ...comicDetails,
        ...gameDetails,
        ...barcode,
      };
    })
    .filter(
      (copy) =>
        copy.format ||
        copy.edition ||
        copy.seasons.length > 0 ||
        copy.completeSeries ||
        copy.volumes?.length ||
        copy.variantName ||
        copy.variantLetter ||
        copy.publisher ||
        copy.pageCount ||
        copy.publicationDate ||
        copy.country ||
        copy.language ||
        copy.translators?.length ||
        copy.barcode ||
        copy.completeness ||
        copy.hasBox ||
        copy.hasManual ||
        copy.region,
    );
}

const isSameKind = (a: CopyFields, b: CopyFields) =>
  a.format?.toLowerCase() === b.format?.toLowerCase() && a.edition?.toLowerCase() === b.edition?.toLowerCase();

/**
 * Adds manga volumes to the copy with the same format and edition, so a shelf
 * scanned one volume at a time stays one copy. A volume with no format or
 * edition joins the first copy, unless some copy already holds it.
 */
export function mergeVolumes(existing: CopyFields[], added: CopyFields[]): CopyFields[] {
  const merged = [...existing];
  for (const copy of added) {
    const isPlain = !copy.format && !copy.edition;
    const held = isPlain ? ownedVolumes(merged) : [];
    const volumes = (copy.volumes ?? []).filter((volume) => !held.includes(volume));
    const sameKind = merged.findIndex((candidate) => isSameKind(candidate, copy));
    const index = sameKind === -1 && isPlain ? 0 : sameKind;
    const target = merged[index];
    if (target) merged[index] = { ...target, volumes: sortedUnique([...(target.volumes ?? []), ...volumes]) };
    else merged.push({ ...copy, volumes: sortedUnique(volumes) });
  }
  return merged;
}

/** The fields entries had before copies existed. */
export interface LegacyCopyFields {
  platforms: string[];
  platform: string | null;
  ownedSeasons: number[];
  completeSeries: boolean;
}

/**
 * Copies for an entry saved before copies existed: one per recorded format.
 * A TV show's seasons go on its only copy (or a copy with no format, when
 * none was recorded). With several formats there's no telling which copy
 * holds them, so they go on the first, and `seasonsGuessed` says so.
 */
export function legacyCopies(
  row: LegacyCopyFields,
  mediaType: MediaType,
): { copies: CopyFields[]; seasonsGuessed: boolean } {
  const formats = storedPlatforms(row);
  const hasSeasons = mediaType === "TV" && (row.completeSeries || row.ownedSeasons.length > 0);
  const seasonFields = { seasons: row.ownedSeasons, completeSeries: row.completeSeries };

  if (formats.length === 0) {
    const copies = hasSeasons ? [{ format: null, edition: null, ...seasonFields }] : [];
    return { copies: cleanCopies(copies, mediaType), seasonsGuessed: false };
  }

  const copies = formats.map((format, index) => ({
    format,
    edition: null,
    ...(index === 0 && hasSeasons ? seasonFields : { seasons: [], completeSeries: false }),
  }));
  return { copies: cleanCopies(copies, mediaType), seasonsGuessed: hasSeasons && formats.length > 1 };
}

/**
 * What an entry's copies add up to, in the fields the rest of the app
 * already reads: every format once, and the seasons held by any copy
 * ("complete series" if any copy is a full set).
 */
export function copiesSummary(copies: CopyFields[]): {
  platforms: string[];
  ownedSeasons: number[];
  completeSeries: boolean;
} {
  const completeSeries = copies.some((copy) => copy.completeSeries);
  return {
    platforms: normalizePlatforms(copies.flatMap((copy) => (copy.format ? [copy.format] : []))),
    ownedSeasons: completeSeries ? [] : sortedUnique(copies.flatMap((copy) => copy.seasons)),
    completeSeries,
  };
}

/**
 * Prisma update data that replaces an entry's copies, and clears the older
 * fields so they can't disagree with the copies (reads ignore them once
 * copies exist).
 */
export function replaceCopiesData(copies: CopyFields[]) {
  return {
    copies: { deleteMany: {}, create: copies },
    platforms: [],
    platform: null,
    ownedSeasons: [],
    completeSeries: false,
  };
}
