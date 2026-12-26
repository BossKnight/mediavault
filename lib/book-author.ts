import { comparableTitle } from "@/lib/comparable-title";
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

/** An author's name to show and to file by, or null when it's unknown. */
export function readAuthor(creator: string | null): BookAuthor | null {
  const tidied = tidyInitials(readingOrder(creator ?? "").split(/\s+/).filter(Boolean)).join(" ");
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
  const wanted = search.toLowerCase();
  return creators.filter((creator) => {
    const author = readAuthor(creator);
    return [creator, author?.name, author?.filedAs].some((name) => name?.toLowerCase().includes(wanted));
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
