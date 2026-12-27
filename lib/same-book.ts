import { readAuthor } from "@/lib/book-author";
import { automaticBookSeries, bookOwnTitle } from "@/lib/book-series";
import { comparableTitle } from "@/lib/comparable-title";

interface BookTitle {
  title: string;
  creator: string | null;
}

interface BookNames {
  full: string;
  first: string;
  last: string;
}

/** "Goosebumps - Deep Trouble" is also just "Deep Trouble", and "Dracula: A Novel" also "Dracula". */
function readNames(title: string): BookNames {
  const parts = title.split(/\s+[-–]\s+|:\s+/).map(comparableTitle).filter(Boolean);
  return { full: comparableTitle(title), first: parts[0] ?? "", last: parts.at(-1) ?? "" };
}

const authorKey = (creator: string | null) => {
  const author = readAuthor(creator);
  return author && comparableTitle(author.name);
};

/** A book's series and place in it, for one whose number is known. */
function numberedPlace(book: BookTitle) {
  const series = automaticBookSeries(book);
  return series?.numberLabel ? { series: comparableTitle(series.name), order: series.order } : null;
}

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
  const [placeA, placeB] = [a, b].map(({ title }) => numberedPlace({ title, creator }));
  if (placeA && placeB && placeA.series === placeB.series) return placeA.order === placeB.order;

  const [namesA, namesB] = [a, b].map(({ title }) => readNames(bookOwnTitle({ title, creator }))) as [BookNames, BookNames];
  if (!namesA.full || !namesB.full) return false;
  return (
    [namesB.full, namesB.first, namesB.last].includes(namesA.full) ||
    [namesA.first, namesA.last].includes(namesB.full)
  );
}
