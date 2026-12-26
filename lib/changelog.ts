import { MEDIA_TYPE_SECTION_LABELS, MEDIA_TYPES, type MediaType } from "@/types/media";

/** Where an update belongs: one media section, or the app as a whole. */
export type ChangelogSection = "APP" | MediaType;

export interface SectionChanges {
  /** New features and improvements to existing ones. */
  new?: string[];
  /** Things that were broken and now work. */
  fixed?: string[];
}

/**
 * What one pull request changed. Say what people can now do, in plain words,
 * and leave out internal work. Anyone may read these, so no personal or
 * security details.
 */
export interface ChangelogChange {
  /** A few words for the day's title, such as "real game boxes". Leave it out for small changes. */
  headline?: string;
  sections: Partial<Record<ChangelogSection, SectionChanges>>;
}

export interface ChangelogDay {
  /** The Pacific day the updates went live (YYYY-MM-DD). Also the entry's address on the page (/changelog#date). */
  date: string;
  title: string;
  sections: Partial<Record<ChangelogSection, SectionChanges>>;
}

export const CHANGELOG_SECTIONS: readonly ChangelogSection[] = ["APP", ...MEDIA_TYPES];

export const CHANGELOG_SECTION_LABELS: Record<ChangelogSection, string> = {
  APP: "MediaVault",
  ...MEDIA_TYPE_SECTION_LABELS,
};

export const CHANGE_GROUPS = [
  { key: "new", label: "New", tone: "success" },
  { key: "fixed", label: "Fixed", tone: "warning" },
] as const;

const MAX_HEADLINES = 3;
const UNTITLED_DAY = "Small improvements and fixes";
const headlineList = new Intl.ListFormat("en-US");

function dayTitle(changes: ChangelogChange[]) {
  const headlines = changes.flatMap(({ headline }) => headline ?? []).slice(0, MAX_HEADLINES);
  const title = headlineList.format(headlines);
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : UNTITLED_DAY;
}

function combineSections(changes: ChangelogChange[]) {
  const sections: ChangelogDay["sections"] = {};
  for (const section of CHANGELOG_SECTIONS) {
    const inSection = changes.flatMap((change) => change.sections[section] ?? []);
    if (inSection.length === 0) continue;
    sections[section] = {
      new: inSection.flatMap((lines) => lines.new ?? []),
      fixed: inSection.flatMap((lines) => lines.fixed ?? []),
    };
  }
  return sections;
}

/** Joins the changes of each day into one entry, newest day first. Each path ends in <day>/<file name>. */
export function combineChanges(changesByPath: Record<string, ChangelogChange>): ChangelogDay[] {
  const changesByDate = new Map<string, ChangelogChange[]>();
  for (const [path, change] of Object.entries(changesByPath)) {
    const date = path.split("/").at(-2) ?? "";
    changesByDate.set(date, [...(changesByDate.get(date) ?? []), change]);
  }
  return [...changesByDate]
    .toSorted(([first], [second]) => second.localeCompare(first))
    .map(([date, changes]) => ({ date, title: dayTitle(changes), sections: combineSections(changes) }));
}

// The date has no time of day, so it is read and shown in UTC to keep the same day everywhere.
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export function formatChangelogDate(date: string) {
  return dateFormat.format(new Date(date));
}

// Canadian English writes dates as YYYY-MM-DD, the format entries use.
const pacificDayFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Los_Angeles",
});

/** The days that are over in Pacific time. A day's entry stays hidden until then, so it appears once and complete. */
export function getPublishedDays(days: ChangelogDay[], now = new Date()) {
  const today = pacificDayFormat.format(now);
  return days.filter((day) => day.date < today);
}
