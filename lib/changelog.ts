import { MEDIA_TYPE_SECTION_LABELS, MEDIA_TYPES, type MediaType } from "@/types/media";

/** Where an update belongs: one media section, or the app as a whole. */
export type ChangelogSection = "APP" | MediaType;

export interface SectionChanges {
  /** New features and improvements to existing ones. */
  new?: string[];
  /** Things that were broken and now work. */
  fixed?: string[];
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
