import { sectionFilterKeys } from "@/lib/catalog-params";
import { loadTaggedEntries, makeTag, type FilterTag, type ListSection, type TaggedEntry } from "@/lib/section-tags";
import {
  BOOK_KIND_LABELS,
  FILTER_KEYS,
  PHYSICAL_FORMATS,
  releasePeriods,
  type FilterChoices,
  type FilterKey,
  type FilterOption,
  type SectionFilter,
} from "@/types/media";

/** Whether an entry fits every filter chosen, ignoring case, since custom names are typed by hand. */
export function matchesChoices({ tags }: Pick<TaggedEntry, "tags">, choices: FilterChoices): boolean {
  return FILTER_KEYS.every((key) => {
    const choice = choices[key]?.toLowerCase();
    return !choice || (tags[key] ?? []).some(({ value }) => value.toLowerCase() === choice);
  });
}

/** The options a filter always lists, even with nothing in them. */
function usualOptions({ ownership, mediaType }: ListSection, key: FilterKey): readonly string[] {
  if (key !== "format" || mediaType === "GAME") return [];
  if (mediaType === "BOOK") return Object.values(BOOK_KIND_LABELS);
  return ownership === "OWNED" ? PHYSICAL_FORMATS : [];
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function compareTags(a: FilterTag, b: FilterTag): number {
  if (a.sortKey === null || b.sortKey === null) return Number(a.sortKey === null) - Number(b.sortKey === null);
  return collator.compare(a.sortKey, b.sortKey);
}

/** Puts each year inside its decade, newest first. */
function nestYears(options: FilterOption[]): FilterOption[] {
  const isYear = ({ value }: FilterOption) => /^\d{4}$/.test(value);
  const years = options.filter(isYear).reverse();
  const others = options.filter((option) => !isYear(option));
  const decades = others.filter(({ value }) => /^\d{4}s$/.test(value)).reverse();
  return [
    ...decades.map((decade) => ({
      ...decade,
      years: years.filter(({ value }) => releasePeriods(value).includes(decade.value)),
    })),
    ...others.filter((option) => !decades.includes(option)),
  ];
}

/**
 * One filter's options from A to Z, with how many each holds; an entry with
 * copies on two platforms counts for both. Movies and TV shows always list the
 * usual formats first, oldest first, and books always list fiction and non-fiction.
 */
export function buildFilter(entries: TaggedEntry[], section: ListSection, key: FilterKey): SectionFilter {
  const usual = usualOptions(section, key).map((name) => ({ tag: makeTag(name), count: 0 }));
  const counted = new Map(usual.map((option) => [option.tag.value.toLowerCase(), option]));
  for (const { count, tags } of entries) {
    for (const tag of tags[key] ?? []) {
      const id = tag.value.toLowerCase();
      const current = counted.get(id);
      counted.set(id, { tag: current?.tag ?? tag, count: (current?.count ?? 0) + count });
    }
  }
  const all = [...counted.values()];
  const others = all.slice(usual.length).sort((a, b) => compareTags(a.tag, b.tag));
  const options = [...all.slice(0, usual.length), ...others].map(({ tag: { value, label }, count }) => ({ value, label, count }));
  return {
    key,
    total: entries.reduce((sum, { count }) => sum + count, 0),
    options: key === "date" ? nestYears(options) : options,
    ...(section.ownership === "OWNED" && section.mediaType === "MANGA" && { countsVolumes: true as const }),
  };
}

/** Every filter a section offers. Each counts what the choices in the others leave. */
export function buildSectionFilters(
  entries: TaggedEntry[],
  section: ListSection,
  choices: FilterChoices = {},
): SectionFilter[] {
  return sectionFilterKeys(section.mediaType).map((key) => {
    const otherChoices = { ...choices, [key]: undefined };
    return buildFilter(entries.filter((entry) => matchesChoices(entry, otherChoices)), section, key);
  });
}

/** Every filter worth offering in a section: one where all titles are under "No genre" can't narrow anything. */
export async function loadSectionFilters(userId: string, section: ListSection): Promise<SectionFilter[]> {
  const entries = await loadTaggedEntries(userId, section);
  const hasNames = (key: FilterKey) => entries.some(({ tags }) => tags[key]?.some(({ sortKey }) => sortKey !== null));
  return buildSectionFilters(entries, section).filter(({ key }) => hasNames(key));
}
