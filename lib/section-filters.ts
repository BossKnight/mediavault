import { readAuthor } from "@/lib/book-author";
import { readBookKind } from "@/lib/book-kind";
import { sectionFilterKeys } from "@/lib/catalog-params";
import { loadComicSeries } from "@/lib/comic-series";
import { copiesSummary, legacyCopies } from "@/lib/copies";
import { prisma } from "@/lib/prisma";
import { titleSortKey } from "@/lib/title-order";
import { ownedVolumes } from "@/lib/volumes";
import {
  BOOK_KIND_LABELS,
  FILTER_KEYS,
  NO_SERIES,
  PHYSICAL_FORMATS,
  UNKNOWN_AUTHOR,
  bookKindLabel,
  getDisplayTitle,
  platformName,
  type FilterChoices,
  type FilterKey,
  type FilterOption,
  type MediaType,
  type SectionFilter,
} from "@/types/media";

/** One entry's place in a filter. `count` is what it adds there: itself, or a manga's volumes. */
interface FilterTag extends FilterOption {
  // What the A to Z order reads. Null goes last, for "Unknown author".
  sortKey: string | null;
}

export interface TaggedEntry {
  id: string;
  tags: Partial<Record<FilterKey, FilterTag[]>>;
}

/** One entry's tag for a value, with the name it's shown by and the one it's filed by where those differ. */
export function makeTag(value: string, fields: Partial<Omit<FilterTag, "value">> = {}): FilterTag {
  const label = fields.label ?? value;
  return { label, sortKey: label, count: 1, ...fields, value };
}

async function loadBookTags(userId: string): Promise<TaggedEntry[]> {
  const rows = await prisma.userMediaProgress.findMany({
    where: { userId, ownership: "OWNED", mediaItem: { mediaType: "BOOK" } },
    select: { id: true, bookKindOverride: true, mediaItem: { select: { title: true, genres: true, creator: true } } },
  });
  return rows.map(({ id, bookKindOverride, mediaItem }) => {
    const author = readAuthor(mediaItem.creator);
    return {
      id,
      tags: {
        format: [makeTag(bookKindLabel(bookKindOverride ?? readBookKind(mediaItem)))],
        author: [author ? makeTag(author.name, { sortKey: author.filedAs }) : makeTag(UNKNOWN_AUTHOR, { sortKey: null })],
      },
    };
  });
}

async function loadComicTags(userId: string): Promise<TaggedEntry[]> {
  const [rows, seriesById] = await Promise.all([
    prisma.userMediaProgress.findMany({
      where: { userId, ownership: "OWNED", mediaItem: { mediaType: "COMIC" } },
      select: { id: true },
    }),
    loadComicSeries(userId),
  ]);
  return rows.map(({ id }) => {
    const name = seriesById.get(id)?.name;
    const series = name ? makeTag(name, { sortKey: titleSortKey(name) }) : makeTag(NO_SERIES, { sortKey: null });
    return { id, tags: { series: [series] } };
  });
}

/** A manga entry is a whole series, so it counts the volumes owned. */
async function loadMangaTags(userId: string): Promise<TaggedEntry[]> {
  const rows = await prisma.userMediaProgress.findMany({
    where: { userId, ownership: "OWNED", mediaItem: { mediaType: "MANGA" } },
    select: {
      id: true,
      titleOverride: true,
      mediaItem: { select: { title: true } },
      copies: { select: { volumes: true } },
    },
  });
  return rows.map((row) => {
    const title = getDisplayTitle(row);
    const count = ownedVolumes(row.copies).length;
    return { id: row.id, tags: { series: [makeTag(title, { sortKey: titleSortKey(title), count })] } };
  });
}

/**
 * Platforms and formats, read the way the list shows them. Older entries keep
 * theirs in other fields and other spellings ("PlayStation 2" for "PS2"),
 * which a database filter would miss.
 */
async function loadFormatTags(userId: string, mediaType: MediaType): Promise<TaggedEntry[]> {
  const rows = await prisma.userMediaProgress.findMany({
    where: { userId, ownership: "OWNED", mediaItem: { mediaType } },
    select: {
      id: true,
      platforms: true,
      platform: true,
      ownedSeasons: true,
      completeSeries: true,
      copies: { select: { format: true, edition: true, seasons: true, completeSeries: true } },
    },
  });
  return rows.map((row) => {
    const copies = row.copies.length > 0 ? row.copies : legacyCopies(row, mediaType).copies;
    const format = copiesSummary(copies).platforms.map((name) => makeTag(name, { label: platformName(name) }));
    return { id: row.id, tags: { format } };
  });
}

/** Every owned entry in one section, with its place in each of the section's filters. */
export async function loadTaggedEntries(userId: string, mediaType: MediaType): Promise<TaggedEntry[]> {
  if (mediaType === "BOOK") return loadBookTags(userId);
  if (mediaType === "COMIC") return loadComicTags(userId);
  if (mediaType === "MANGA") return loadMangaTags(userId);
  return loadFormatTags(userId, mediaType);
}

/** Whether an entry fits every filter chosen, ignoring case, since custom names are typed by hand. */
export function matchesChoices({ tags }: Pick<TaggedEntry, "tags">, choices: FilterChoices): boolean {
  return FILTER_KEYS.every((key) => {
    const choice = choices[key]?.toLowerCase();
    return !choice || (tags[key] ?? []).some(({ value }) => value.toLowerCase() === choice);
  });
}

/** The options a filter always lists, even with nothing in them. */
function usualOptions(mediaType: MediaType, key: FilterKey): readonly string[] {
  if (key !== "format" || mediaType === "GAME") return [];
  return mediaType === "BOOK" ? Object.values(BOOK_KIND_LABELS) : PHYSICAL_FORMATS;
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function compareTags(a: FilterTag, b: FilterTag): number {
  if (a.sortKey === null || b.sortKey === null) return Number(a.sortKey === null) - Number(b.sortKey === null);
  return collator.compare(a.sortKey, b.sortKey);
}

/**
 * One filter's options from A to Z, with how many each holds; an entry with
 * copies on two platforms counts for both. Movies and TV shows always list the
 * usual formats first, oldest first, and books always list fiction and non-fiction.
 */
export function buildFilter(entries: TaggedEntry[], mediaType: MediaType, key: FilterKey): SectionFilter {
  const usual = usualOptions(mediaType, key).map((name) => makeTag(name, { count: 0 }));
  const counted = new Map(usual.map((tag) => [tag.value.toLowerCase(), tag]));
  const tags = entries.flatMap((entry) => entry.tags[key] ?? []);
  for (const tag of tags) {
    const current = counted.get(tag.value.toLowerCase());
    counted.set(tag.value.toLowerCase(), current ? { ...current, count: current.count + tag.count } : tag);
  }
  const all = [...counted.values()];
  const others = all.slice(usual.length).sort(compareTags);
  return {
    key,
    total: mediaType === "MANGA" ? tags.reduce((sum, { count }) => sum + count, 0) : entries.length,
    options: [...all.slice(0, usual.length), ...others].map(({ value, label, count }) => ({ value, label, count })),
  };
}

/** Every filter a vault section offers. */
export async function loadSectionFilters(userId: string, mediaType: MediaType): Promise<SectionFilter[]> {
  const entries = await loadTaggedEntries(userId, mediaType);
  return sectionFilterKeys("OWNED", mediaType).map((key) => buildFilter(entries, mediaType, key));
}
