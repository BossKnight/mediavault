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
  // Movies and TV only, when one person did the job. Null when there's no photo.
  photoUrl?: string | null;
}

/** Turns people with their jobs ("Writer, Artist") into jobs with their people, in the order of `roles`. */
export function groupByRole(people: Credit[], roles: readonly string[]): RoleCredit[] {
  const peopleByRole = new Map<string, Credit[]>(roles.map((role) => [role, []]));
  for (const person of people) {
    for (const job of person.role?.split(", ") ?? []) peopleByRole.set(job, [...(peopleByRole.get(job) ?? []), person]);
  }
  return [...peopleByRole]
    .filter(([, workers]) => workers.length > 0)
    .map(([role, workers]) => {
      const photoUrl = workers.length === 1 ? workers[0]?.photoUrl : undefined;
      return { role, names: workers.map(({ name }) => name), ...(photoUrl !== undefined && { photoUrl }) };
    });
}
