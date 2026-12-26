import type { Credit } from "@/types/media";

/** Creator jobs worth listing, in credit order. VerseDB also credits editors and production staff. */
export const CREATOR_ROLES = [
  "Writer",
  "Scripter",
  "Artist",
  "Penciller",
  "Inker",
  "Colorist",
  "Letterer",
  "Cover Artist",
];

/** Turns people with their jobs ("Writer, Artist") into jobs with their people, in credit order. */
export function groupByRole(creators: Credit[]): { role: string; names: string[] }[] {
  const namesByRole = new Map<string, string[]>(CREATOR_ROLES.map((role) => [role, []]));
  for (const { name, role } of creators) {
    for (const job of role?.split(", ") ?? []) namesByRole.set(job, [...(namesByRole.get(job) ?? []), name]);
  }
  return [...namesByRole].map(([role, names]) => ({ role, names })).filter(({ names }) => names.length > 0);
}
