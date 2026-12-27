import type { CreditKind } from "@prisma/client";

export interface Principal {
  imdbId: string;
  personId: string;
  kind: CreditKind;
  role: string | null;
  position: number;
}

export interface TitleCredit {
  personId: string;
  kind: CreditKind;
  name: string;
  role: string | null;
  position: number;
}

const CAST_CATEGORIES = new Set(["actor", "actress", "self"]);

// Only the leading jobs: IMDb also lists casting, editing, production design
// and archive footage.
const CREW_JOBS = new Map([
  ["director", "Director"],
  ["writer", "Writer"],
  ["producer", "Producer"],
  ["composer", "Composer"],
  ["cinematographer", "Cinematographer"],
]);

/** Reads a title.principals row, or returns null for a job that isn't shown. */
export function parsePrincipal(columns: string[]): Principal | null {
  const [imdbId, ordering, personId, category, job, characters] = columns;
  if (!imdbId || !personId || !category) return null;

  const position = Number(ordering);
  if (CAST_CATEGORIES.has(category)) {
    return { imdbId, personId, kind: "CAST", role: parseCharacters(characters), position };
  }
  const crewJob = CREW_JOBS.get(category);
  if (!crewJob) return null;
  const role = job?.startsWith("created by") ? "Creator" : crewJob;
  return { imdbId, personId, kind: "CREW", role, position };
}

/** Characters come as a JSON list, such as ["Tony Stark","Iron Man"], or \N for none. */
function parseCharacters(value: string | undefined): string | null {
  if (!value?.startsWith("[")) return null;
  try {
    const names: unknown = JSON.parse(value);
    return Array.isArray(names) && names.length > 0 ? names.join(", ") : null;
  } catch {
    // A character name isn't worth losing the credit over.
    return null;
  }
}

/**
 * One title's credits in billing order. IMDb gives each job its own row, so
 * someone who wrote and directed becomes one credit, "Director, Writer".
 */
export function buildCredits(principals: Principal[], namesById: ReadonlyMap<string, string>): TitleCredit[] {
  const credits = new Map<string, TitleCredit & { roles: Set<string> }>();
  for (const { personId, kind, role, position } of principals.toSorted((a, b) => a.position - b.position)) {
    const name = namesById.get(personId);
    if (!name) continue;
    const key = `${kind}:${personId}`;
    const credit = credits.get(key) ?? { personId, kind, name, role: null, position, roles: new Set<string>() };
    if (role) credit.roles.add(role);
    credits.set(key, credit);
  }
  return [...credits.values()].map(({ roles, ...credit }) => ({
    ...credit,
    role: roles.size > 0 ? [...roles].join(", ") : null,
  }));
}
