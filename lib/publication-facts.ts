import type { CatalogEntry, ComicInfo, PublicationDetails } from "@/types/media";

export interface PublicationHeading {
  name: string;
  // Tells apart series that share a name. Only for single issues.
  startYear: number | null;
  // "#8" or "Vol. 1"
  badge: string | null;
  // Its own title, such as "The Dying City".
  subtitle: string | null;
}

/** Splits a comic's title, such as "Avengers #8", so that the number can stand out. */
export function publicationHeading(title: string, comic: (ComicInfo & Pick<PublicationDetails, "storyTitle">) | null): PublicationHeading {
  const plain = { name: title, startYear: null, badge: null, subtitle: null };
  if (!comic?.issueNumber) return plain;
  const { seriesName: name, seriesStartYear: startYear, issueNumber, storyTitle } = comic;
  if (title === `${name} #${issueNumber}`) return { name, startYear, badge: `#${issueNumber}`, subtitle: storyTitle ?? null };

  const volume = `Vol. ${issueNumber}`;
  if (title === `${name} ${volume}`) return { ...plain, name, badge: volume };
  const withSubtitle = `${name} ${volume}: `;
  if (title.startsWith(withSubtitle)) return { ...plain, name, badge: volume, subtitle: title.slice(withSubtitle.length) };
  return plain;
}

/** "Jun 7, 2017", or "2017" for January 1, which is how a date is stored when only its year is known. */
export function formatReleaseDate(date: string): string {
  if (date.slice(5, 10) === "01-01") return date.slice(0, 4);
  return formatDay(date);
}

/** "Aug 4, 2017" */
export const formatDay = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Aug 2017" */
export const formatCoverDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export interface DatedFact {
  label: string;
  date: string;
}

/** When a comic, or a manga's first and latest volumes, came out. */
export function publicationDates({ releaseDate, comic }: CatalogEntry["mediaItem"]): DatedFact[] {
  const { coverDate, firstVolumeDate, latestVolumeDate } = comic ?? {};
  if (firstVolumeDate) {
    const first = { label: "First volume", date: formatReleaseDate(firstVolumeDate) };
    if (!latestVolumeDate || latestVolumeDate === firstVolumeDate) return [first];
    return [first, { label: "Latest volume", date: formatReleaseDate(latestVolumeDate) }];
  }
  // A comic without a release date is stored with its cover date in that place.
  const isReleaseKnown = releaseDate && releaseDate !== coverDate;
  return [
    ...(isReleaseKnown ? [{ label: "Release", date: formatReleaseDate(releaseDate) }] : []),
    ...(coverDate ? [{ label: "Cover", date: formatCoverDate(coverDate) }] : []),
  ];
}

// The first year of each age, as collectors usually count them.
const COMIC_AGES = [
  { from: 1985, name: "Modern Age" },
  { from: 1970, name: "Bronze Age" },
  { from: 1956, name: "Silver Age" },
  { from: 1938, name: "Golden Age" },
];

/** Which age of comics a date falls in. Null before the Golden Age. */
export function comicAge(date: string): string | null {
  const year = Number(date.slice(0, 4));
  return COMIC_AGES.find(({ from }) => year >= from)?.name ?? null;
}

/** "English" for "en" */
export function languageName(code: string): string | undefined {
  return new Intl.DisplayNames(["en"], { type: "language" }).of(code);
}
