import { describe, expect, it } from "vitest";
import { automaticSeries, effectiveSeries } from "@/lib/movie-series";
import { sortBySeries } from "@/lib/series-order";

interface Book {
  title: string;
  creator: string | null;
  editionYear: number;
  typedSeries?: string;
  place?: number;
}

const book = (title: string, creator: string | null) => ({
  mediaType: "BOOK" as const,
  title,
  creator,
  externalId: title,
  seriesName: null,
});

function sortedBooks(books: Book[]) {
  const entries = books.map(({ title, creator, editionYear, typedSeries, place }) => ({
    id: title,
    title,
    releaseDate: new Date(Date.UTC(editionYear, 0)),
    series: effectiveSeries(book(title, creator), typedSeries ?? null),
    seriesPosition: place ?? null,
  }));
  return sortBySeries(entries).map(({ title }) => title);
}

describe("book series", () => {
  it("puts The Lord of the Rings after The Hobbit, whichever edition is older", () => {
    const books: Book[] = [
      { title: "The Lord of the Rings Illustrated Edition", creator: "J.R.R. Tolkien", editionYear: 2021 },
      { title: "I Will Fear No Evil", creator: "Robert A. Heinlein", editionYear: 1985 },
      { title: "Horns", creator: "Joe Hill", editionYear: 2011 },
      { title: "Hobbit Illustrated by the Author", creator: "J.R.R. Tolkien", editionYear: 2023 },
      { title: "Frankenstein", creator: "Mary Shelley", editionYear: 2015 },
    ];

    expect(sortedBooks(books)).toEqual([
      "Frankenstein",
      "Hobbit Illustrated by the Author",
      "The Lord of the Rings Illustrated Edition",
      "Horns",
      "I Will Fear No Evil",
    ]);
  });

  it("orders the separate volumes by story", () => {
    const books = ["The Return of the King", "The Lord of the Rings: The Two Towers", "The Fellowship of the Ring", "The Hobbit"];

    expect(sortedBooks(books.map((title) => ({ title, creator: "J. R. R. Tolkien", editionYear: 2000 })))).toEqual(
      books.toReversed(),
    );
  });

  it("groups books by a typed series and place", () => {
    const books: Book[] = [
      { title: "The Drawing of the Three", creator: "Stephen King", editionYear: 1990, typedSeries: "The Dark Tower", place: 2 },
      { title: "The Gunslinger", creator: "Stephen King", editionYear: 2003, typedSeries: "The Dark Tower", place: 1 },
      { title: "Horns", creator: "Joe Hill", editionYear: 2011 },
    ];

    expect(sortedBooks(books)).toEqual(["The Gunslinger", "The Drawing of the Three", "Horns"]);
  });

  it("leaves other books, and books taken out by hand, on their own", () => {
    expect(automaticSeries(book("The Hobbit Companion", "David Day"))).toBeNull();
    expect(automaticSeries(book("The Hobbit", null))).toBeNull();
    expect(automaticSeries(book("The Silmarillion", "J.R.R. Tolkien"))).toBeNull();
    expect(effectiveSeries(book("The Hobbit", "J.R.R. Tolkien"), "")).toBeNull();
    expect(effectiveSeries(book("Horns", "Joe Hill"), null)).toBeNull();
  });
});
