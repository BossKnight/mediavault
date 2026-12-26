import { describe, expect, it } from "vitest";
import { authorsMatching, readAuthor, sortByAuthor } from "@/lib/book-author";
import { automaticBookSeries } from "@/lib/book-series";

describe("readAuthor", () => {
  it.each([
    ["Stephen King", "Stephen King", "King, Stephen"],
    ["Robert Lawrence Stine", "R.L. Stine", "Stine, R.L."],
    ["R. L. Stine", "R.L. Stine", "Stine, R.L."],
    ["J. R. R. Tolkien", "J.R.R. Tolkien", "Tolkien, J.R.R."],
    ["JRR Tolkien", "J.R.R. Tolkien", "Tolkien, J.R.R."],
    ["Robert A Heinlein", "Robert A. Heinlein", "Heinlein, Robert A."],
    ["Ursula K. Le Guin", "Ursula K. Le Guin", "Le Guin, Ursula K."],
    ["Kurt Vonnegut Jr.", "Kurt Vonnegut Jr.", "Vonnegut, Kurt Jr."],
    ["Kurt Vonnegut, Jr.", "Kurt Vonnegut Jr.", "Vonnegut, Kurt Jr."],
    ["King, Stephen", "Stephen King", "King, Stephen"],
    ["Van Morrison", "Van Morrison", "Morrison, Van"],
    ["Homer", "Homer", "Homer"],
    ["Neil Gaiman and Terry Pratchett", "Neil Gaiman", "Gaiman, Neil"],
    ["Neil Gaiman, Terry Pratchett", "Neil Gaiman", "Gaiman, Neil"],
    ["Gaiman, Neil & Pratchett, Terry", "Neil Gaiman", "Gaiman, Neil"],
    ["Gaiman, Neil; Pratchett, Terry", "Neil Gaiman", "Gaiman, Neil"],
    ["R. L. Stine with Joe Arthur", "R.L. Stine", "Stine, R.L."],
    ["Kurt Vonnegut, Jr., Joe Hill", "Kurt Vonnegut Jr.", "Vonnegut, Kurt Jr."],
    ["Le Guin, Ursula K.", "Ursula K. Le Guin", "Le Guin, Ursula K."],
    ["Garcia Marquez, Gabriel", "Gabriel Garcia Marquez", "Marquez, Gabriel Garcia"],
    ["Penn & Teller", "Penn & Teller", "Teller, Penn &"],
    ["Leonard Sandler", "Leonard Sandler", "Sandler, Leonard"],
  ])("files %j", (creator, name, filedAs) => {
    expect(readAuthor(creator)).toEqual({ name, filedAs });
  });

  it.each([null, "", "  "])("has no author for %j", (creator) => {
    expect(readAuthor(creator)).toBeNull();
  });
});

describe("authorsMatching", () => {
  it("matches a name as stored, as shown and as filed", () => {
    const creators = ["Robert Lawrence Stine", "Joe Hill"];

    for (const search of ["lawrence", "R.L. St", "stine, r"]) {
      expect(authorsMatching(creators, search)).toEqual(["Robert Lawrence Stine"]);
    }
    expect(authorsMatching(creators, "Asimov")).toEqual([]);
  });
});

describe("sortByAuthor", () => {
  const book = (title: string, creator: string | null) => ({
    id: title,
    title,
    creator,
    releaseDate: null,
    series: automaticBookSeries({ title, creator }),
    seriesPosition: null,
  });

  it("sorts by last name, then title, with series at their own name and unknown authors last", () => {
    const books = [
      book("Beowulf", null),
      book("The Haunting Hour", "R.L. Stine"),
      book("Goosebumps Series 2000 - Cry of the Cat", "Robert Lawrence Stine"),
      book("Welcome to Dead House", "R. L. Stine"),
      book("Fear Street", "R.L. Stine"),
      book("Creature teacher", "Tom B. Stone"),
      book("The Gods Themselves", "Isaac Asimov"),
      book("Nemesis", "Isaac Asimov"),
    ];

    expect(sortByAuthor(books).map(({ title }) => title)).toEqual([
      "The Gods Themselves",
      "Nemesis",
      "Fear Street",
      "Welcome to Dead House",
      "Goosebumps Series 2000 - Cry of the Cat",
      "The Haunting Hour",
      "Creature teacher",
      "Beowulf",
    ]);
  });

  it("returns nothing for an empty list", () => {
    expect(sortByAuthor([])).toEqual([]);
  });
});
