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

/** A movie or TV show's jobs in credit order, as lib/imdb/credits.ts names them. */
export const CREW_ROLES = ["Creator", "Director", "Writer", "Producer", "Composer", "Cinematographer"];

export interface RoleCredit {
  role: string;
  names: string[];
}

/** Turns people with their jobs ("Writer, Artist") into jobs with their people, in the order of `roles`. */
export function groupByRole(people: Credit[], roles: readonly string[]): RoleCredit[] {
  const namesByRole = new Map<string, string[]>(roles.map((role) => [role, []]));
  for (const { name, role } of people) {
    for (const job of role?.split(", ") ?? []) namesByRole.set(job, [...(namesByRole.get(job) ?? []), name]);
  }
  return [...namesByRole].map(([role, names]) => ({ role, names })).filter(({ names }) => names.length > 0);
}
