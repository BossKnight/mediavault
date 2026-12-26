import { readAuthor } from "@/lib/book-author";
import { automaticBookSeries } from "@/lib/book-series";
import { comparableTitle } from "@/lib/comparable-title";

interface BookTitle {
  title: string;
  creator: string | null;
}

/** "Goosebumps - Deep Trouble" is also just "Deep Trouble", and "Dracula: A Novel" also "Dracula". */
function readNames(title: string) {
  const parts = title.split(/\s+[-–]\s+|:\s+/).map(comparableTitle).filter(Boolean);
  return { full: comparableTitle(title), first: parts[0] ?? "", last: parts.at(-1) ?? "" };
}

const authorKey = (creator: string | null) => {
  const author = readAuthor(creator);
  return author && comparableTitle(author.name);
};

/**
 * Whether two records are likely the same book, whatever printing each is of.
 * Not certain enough to act on without asking: "Batman" and "Batman:
 * Knightfall" by one author count too.
 */
export function isLikelySameBook(a: BookTitle, b: BookTitle): boolean {
  const authors = [authorKey(a.creator), authorKey(b.creator)];
  if (authors[0] && authors[1] && authors[0] !== authors[1]) return false;

  // An edition is often stored without its author, which the series goes by.
  const creator = a.creator ?? b.creator;
  const [numberA, numberB] = [a, b].map(({ title }) => automaticBookSeries({ title, creator })?.numberLabel);
  if (numberA && numberB) return numberA === numberB;

  const [namesA, namesB] = [readNames(a.title), readNames(b.title)];
  if (!namesA.full || !namesB.full) return false;
  return (
    [namesB.full, namesB.first, namesB.last].includes(namesA.full) ||
    [namesA.first, namesA.last].includes(namesB.full)
  );
}
