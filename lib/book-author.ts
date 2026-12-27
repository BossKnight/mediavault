import { comparableTitle } from "@/lib/comparable-title";
import { matchesName } from "@/lib/name-search";
import { sortBySeries, type SeriesSortable } from "@/lib/series-order";
import type { BookAuthor } from "@/types/media";

const SUFFIX = /^(?:jr|sr|ii|iii|iv|ph\.?d|m\.?d)\.?$/i;
// Kept with the last name, so Ursula K. Le Guin goes under L.
const PARTICLE = /^(?:d[aeiu]|del|della|den|der|la|le|st\.?|ten|ter|van|von)$/i;
// "J.", "J" and "J.R.R."
const INITIALS = /^(?:\p{Lu}\.)+$|^\p{Lu}$/u;
// "JRR", which only counts before a last name written in lower case.
const JOINED_INITIALS = /^\p{Lu}{2,3}$/u;

// Names providers write in full for authors known by another.
const KNOWN_AS: Record<string, string> = {
  "robert lawrence stine": "R.L. Stine",
  "robert l stine": "R.L. Stine",
};

/** Writes initials one way, so "J. R. R. Tolkien" and "JRR Tolkien" are both "J.R.R. Tolkien". */
function tidyInitials(words: string[]): string[] {
  const hasLowerCase = words.some((word) => /\p{Ll}/u.test(word));
  return words.reduce<string[]>((tidied, word, index) => {
    const isJoined = hasLowerCase && index < words.length - 1 && JOINED_INITIALS.test(word) && !SUFFIX.test(word);
    if (!isJoined && !INITIALS.test(word)) return [...tidied, word];
    const initials = [...word.replaceAll(".", "")].map((letter) => `${letter}.`).join("");
    const previous = tidied.at(-1);
    return previous && INITIALS.test(previous) ? [...tidied.slice(0, -1), previous + initials] : [...tidied, initials];
  }, []);
}

/** Puts a name stored as "King, Stephen" in reading order, leaving "John Smith, Jr." alone. */
function readingOrder(name: string): string {
  const [last, first, ...rest] = name.split(",").map((part) => part.trim());
  return last && first && rest.length === 0 && !SUFFIX.test(first) ? `${first} ${last}` : name.replaceAll(",", " ");
}

const isFullName = (name: string) => name.includes(" ") && !PARTICLE.test(name.split(" ")[0]!);
// "Ursula K." is the rest of a name filed as "Le Guin, Ursula K.", not another author.
const ENDS_WITH_INITIAL = /(?:^|\s)(?:\p{Lu}\.?)+$/u;

/** The first author of "Neil Gaiman and Terry Pratchett", leaving "King, Stephen" and "Penn & Teller" whole. */
function firstAuthor(creator: string): string {
  const [first = "", ...others] = creator.trim().split(/\s*(?:;|&|\band\b|\bwith\b)\s*/i);
  const names = others.length > 0 && !/[\s,]/.test(first) ? creator : first;
  const parts = names.split(/\s*,\s*/).filter(Boolean);
  const [name = "", next = ""] = parts;
  if (!isFullName(name)) return parts.length > 2 ? `${name}, ${next}` : names;
  if (SUFFIX.test(next)) return `${name}, ${next}`;
  const isAnotherAuthor = parts.length > 2 || (isFullName(next) && !ENDS_WITH_INITIAL.test(next));
  return isAnotherAuthor ? name : names;
}

/** The author to show and file a book by, or null when it's unknown. With several, that's the first. */
export function readAuthor(creator: string | null): BookAuthor | null {
  const tidied = tidyInitials(readingOrder(firstAuthor(creator ?? "")).split(/\s+/).filter(Boolean)).join(" ");
  if (!tidied) return null;
  const name = KNOWN_AS[comparableTitle(tidied)] ?? tidied;

  const words = name.split(" ");
  const suffix = words.length > 2 && SUFFIX.test(words.at(-1)!) ? [words.pop()!] : [];
  let lastNameStart = words.length - 1;
  while (lastNameStart > 1 && PARTICLE.test(words[lastNameStart - 1]!)) lastNameStart -= 1;

  const lastName = words.slice(lastNameStart).join(" ");
  const otherNames = [...words.slice(0, lastNameStart), ...suffix].join(" ");
  return { name, filedAs: otherNames ? `${lastName}, ${otherNames}` : lastName };
}

/** The stored names a search matches, as stored, as shown or as filed. */
export function authorsMatching(creators: string[], search: string): string[] {
  return creators.filter((creator) => {
    const author = readAuthor(creator);
    return [creator, author?.name, author?.filedAs].some((name) => name && matchesName(name, search));
  });
}

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Sorts books by author's last name, then as the title sort does. Unknown authors go last. */
export function sortByAuthor<Entry extends SeriesSortable & { creator: string | null }>(entries: Entry[]): Entry[] {
  const booksByAuthor = new Map<string, Entry[]>();
  for (const entry of entries) {
    const filedAs = readAuthor(entry.creator)?.filedAs ?? "";
    const books = booksByAuthor.get(filedAs);
    if (books) books.push(entry);
    else booksByAuthor.set(filedAs, [entry]);
  }
  return [...booksByAuthor]
    .sort(([a], [b]) => Number(!a) - Number(!b) || collator.compare(a, b))
    .flatMap(([, books]) => sortBySeries(books));
}
