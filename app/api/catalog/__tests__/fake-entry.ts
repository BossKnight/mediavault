// A stand-in for the Prisma rows the catalog routes read and write, with
// copies, for route tests that mock Prisma.

import type { GameCopyDetails } from "@/types/media";

type CopyInput = { format?: string | null; edition?: string | null; seasons?: number[]; completeSeries?: boolean; volumes?: number[]; barcode?: string | null; publisher?: string | null; pageCount?: number | null; publicationDate?: string | null; country?: string | null; language?: string | null; translators?: string[]; variantName?: string | null; variantLetter?: string | null } & Partial<GameCopyDetails>;

const storedCopy = (copy: CopyInput, index: number) => ({
  id: `copy-${index + 1}`,
  progressId: "entry-1",
  format: copy.format ?? null,
  edition: copy.edition ?? null,
  seasons: copy.seasons ?? [],
  completeSeries: copy.completeSeries ?? false,
  volumes: copy.volumes ?? [],
  barcode: copy.barcode ?? null,
  publisher: copy.publisher ?? null,
  pageCount: copy.pageCount ?? null,
  publicationDate: copy.publicationDate ?? null,
  country: copy.country ?? null,
  language: copy.language ?? null,
  translators: copy.translators ?? [],
  variantName: copy.variantName ?? null,
  variantCoverUrl: null,
  variantLetter: copy.variantLetter ?? null,
  completeness: copy.completeness ?? null,
  hasBox: copy.hasBox ?? false,
  hasManual: copy.hasManual ?? false,
  region: copy.region ?? null,
  createdAt: new Date("2026-01-01"),
});

export function entryRow({
  mediaType = "MOVIE",
  copies = [],
  ...fields
}: { mediaType?: string; copies?: CopyInput[] } & Record<string, unknown> = {}) {
  return {
    id: "entry-1",
    userId: "user-1",
    mediaItemId: "media-1",
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    platforms: [],
    platform: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    titleOverride: null,
    coverUrlOverride: null,
    releaseDateOverride: null,
    developerOverride: null,
    publisherOverride: null,
    ageRatingOverride: null,
    overviewOverride: null,
    genresOverride: [],
    runtimeOverride: null,
    studiosOverride: [],
    countriesOverride: [],
    languageOverride: null,
    originalTitleOverride: null,
    taglineOverride: null,
    showStatusOverride: null,
    englishTitle: null,
    outline: null,
    subtitleOverride: null,
    authorsOverride: [],
    subjectsOverride: [],
    illustrators: [],
    charactersOverride: [],
    creatorsOverride: {},
    storyTitleOverride: null,
    imprintOverride: null,
    issueNumberOverride: null,
    coverDateOverride: null,
    seriesGroup: null,
    bookKindOverride: null,
    wantedFormat: null,
    images: [],
    boxes: [],
    ...fields,
    copies: copies.map(storedCopy),
    mediaItem: {
      id: "media-1",
      source: "TMDB",
      externalId: "1",
      mediaType,
      title: "Example",
      releaseDate: null,
      coverUrl: null,
      overview: null,
      genres: [],
      creator: null,
      authors: [],
      subtitle: null,
      isbn: null,
      imdbId: null,
      imdbRating: null,
      imdbVotes: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
}

/** prisma.userMediaProgress.update over `current()`: applies fields and nested copy writes. */
export function fakeUpdate(current: () => ReturnType<typeof entryRow> | Promise<ReturnType<typeof entryRow>>) {
  return async ({ data }: { data: Record<string, unknown> & { copies?: { deleteMany?: object; create: CopyInput[] } } }) => {
    const row = await current();
    const { copies, ...fields } = data;
    const kept = copies?.deleteMany ? [] : row.copies;
    const added = (copies?.create ?? []).map((copy, index) => storedCopy(copy, kept.length + index));
    return { ...row, ...fields, copies: [...kept, ...added] };
  };
}
