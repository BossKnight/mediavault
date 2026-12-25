import type { MediaType } from "@/types/media";

export interface ChangelogEntry {
  /** The update's address on the page (/changelog#id), so it must not change once published. */
  id: string;
  /** The day it went out, in Pacific time (YYYY-MM-DD). */
  date: string;
  title: string;
  /** The sections it affects. Left out when it affects all of them. */
  sections?: MediaType[];
  added?: string[];
  changed?: string[];
  fixed?: string[];
}

export const CHANGE_GROUPS = [
  { key: "added", heading: "What’s new", tag: "New", tone: "success" },
  { key: "changed", heading: "Changed", tag: "Changed", tone: "accent" },
  { key: "fixed", heading: "Fixed", tag: "Fixed", tone: "warning" },
] as const;

// The date has no time of day, so it is read and shown in UTC to keep the same day everywhere.
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

export function formatChangelogDate(date: string) {
  return dateFormat.format(new Date(date));
}
