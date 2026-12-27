import { MAX_CHARACTERS } from "@/types/media";

/** "Batman (Bruce Wayne)" is written about as "Batman". */
const nameInText = (name: string) => name.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();

function mentions(text: string, name: string): boolean {
  const words = nameInText(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return words !== "" && new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, "u").test(text);
}

/**
 * Every name once, main characters first. Providers don't say who those are, so
 * they're the ones in the most of a collection's issues, then those its title
 * or plot names. Ties keep the provider's order.
 */
export function rankCharacters(names: string[], texts: (string | null | undefined)[], issues: string[][] = []): string[] {
  const text = texts.filter(Boolean).join("\n").toLowerCase();
  const unique = [...new Set([...names, ...issues.flat()].map((name) => name.trim()).filter(Boolean))];
  const counts = new Map<string, number>();
  for (const issue of issues) for (const name of new Set(issue)) counts.set(name, (counts.get(name) ?? 0) + 1);
  return unique
    .map((name) => ({ name, count: counts.get(name) ?? 0, isNamed: mentions(text, name) }))
    .sort((a, b) => b.count - a.count || Number(b.isNamed) - Number(a.isNamed))
    .slice(0, MAX_CHARACTERS)
    .map(({ name }) => name);
}
