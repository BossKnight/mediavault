import { plainTitle } from "@/lib/comparable-title";

const squash = (plain: string) => plain.replaceAll(" ", "");

/**
 * Whether a search finds a name, ignoring case, accents, punctuation, spacing and word
 * order: "pokemon red", "spiderman" and "rings lord" find Pokémon Red, Spider-Man and
 * The Lord of the Rings. Each word can be cut short, since searches run while typing.
 */
export function matchesName(name: string, search: string): boolean {
  const wanted = plainTitle(search);
  // A search for symbols alone, such as "$", has no words to compare.
  if (!wanted) return name.toLowerCase().includes(search.trim().toLowerCase());
  const plain = plainTitle(name);
  if (squash(plain).includes(squash(wanted))) return true;
  const nameWords = plain.split(" ");
  return wanted.split(" ").every((word) => nameWords.some((nameWord) => nameWord.startsWith(word)));
}
