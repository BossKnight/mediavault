import { describe, expect, it } from "vitest";
import { pickSubjects, readBookKind } from "@/lib/book-kind";

const kindOf = (title: string, ...genres: string[]) => readBookKind({ title, genres });

describe("readBookKind", () => {
  it.each([
    ["a novel", "Dracula", ["English literature", "Horror", "Fiction"]],
    ["a children's novel", "The Haunted Mask", ["Masks", "Juvenile fiction"]],
    ["a novel about a real person", "Wolf Hall", ["Biography", "Biographical fiction", "History"]],
    ["a horror novel about a real person", "Drood", ["Horror fiction", "Biography", "Fiction, biographical"]],
    ["a novel known only by its genre", "Carrie", ["Horror fiction", "Telekinesis"]],
    ["a science fiction novel", "Dune", ["Science fiction", "Deserts"]],
    ["a book with a fictitious character", "Emma", ["Woodhouse, emma (fictitious character)"]],
  ])("reads %s as fiction", (_description, title, genres) => {
    expect(kindOf(title, ...genres)).toBe("FICTION");
  });

  it.each([
    ["a biography", "Steve Jobs", ["Computer engineers", "Biography"]],
    ["an autobiography", "Becoming", ["BIOGRAPHY & AUTOBIOGRAPHY / Political"]],
    ["a novelist's autobiography", "I. Asimov", ["Biography", "Science fiction"]],
    ["a horror novelist's memoir", "On Writing", ["science fiction", "Horror fiction", "Memoir"]],
    ["a guide to writing novels", "Story Craft", ["Language Arts / Writing / Fiction Writing", "Authorship"]],
    ["a book about writing novels", "On Horror", ["Authorship", "Horror fiction--Technique"]],
    ["an exam guide without subjects", "CompTIA Security+ Study Guide", []],
    ["a practice test book", "Network+ Practice Tests", ["Computer networks"]],
    ["a technical book", "Clean Code", ["Computer software, development"]],
    ["a business book", "60 Seconds & You're Hired!", ["BUSINESS & ECONOMICS / Careers"]],
  ])("reads %s as non-fiction", (_description, title, genres) => {
    expect(kindOf(title, ...genres)).toBe("NONFICTION");
  });

  it.each(["Nonfiction", "Non-Fiction", "JUVENILE NONFICTION", "Comics & graphic novels, nonfiction, general"])(
    "doesn't mistake %j for fiction",
    (genre) => {
      expect(kindOf("Maus", "Fiction", genre)).toBe("NONFICTION");
    },
  );

  it("leaves a book unset when nothing says what it is", () => {
    expect(kindOf("Adulting", "Adulthood", "Humor", "Young adults")).toBeNull();
    expect(kindOf("Deep in the Jungle of Doom", "Juvenile literature", "Horror stories")).toBeNull();
    expect(kindOf("The Hobbit")).toBeNull();
  });
});

describe("pickSubjects", () => {
  const vague = ["Dragons", "Wizards", "Dwarves", "Rings", "Caves", "Trolls"];

  it("keeps the first six when they already say what the book is", () => {
    expect(pickSubjects("The Hobbit", ["Fiction", ...vague])).toEqual(["Fiction", ...vague.slice(0, 5)]);
  });

  it("keeps an answer that comes too late in the list", () => {
    expect(pickSubjects("The Hobbit", [...vague, "Fantasy fiction"])).toEqual([...vague.slice(0, 5), "Fiction"]);
    expect(pickSubjects("Sapiens", [...vague, "Non-Fiction"])).toEqual([...vague.slice(0, 5), "Nonfiction"]);
  });

  it("just keeps the first six when no subject says", () => {
    expect(pickSubjects("The Hobbit", [...vague, "Gold"])).toEqual(vague);
    expect(pickSubjects("The Hobbit", [])).toEqual([]);
  });
});
