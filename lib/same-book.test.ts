import { describe, expect, it } from "vitest";
import { isLikelySameBook } from "@/lib/same-book";

const STINE = "R. L. Stine";

describe("isLikelySameBook", () => {
  it.each([
    ["Dracula", "Bram Stoker", "DRACULA", "Stoker, Bram"],
    ["Goosebumps - Deep Trouble", STINE, "Deep Trouble (Goosebumps #19)", "Robert Lawrence Stine"],
    ["Monster Blood", STINE, "Goosebumps: Monster Blood", null],
    ["Goosebumps - Deep Trouble", STINE, "Deep Trouble: Goosebumps #19", STINE],
    ["The Haunted Mask 2", STINE, "The Haunted Mask II", STINE],
    ["Leviathan Wakes (The Expanse, Book 1)", "James S. A. Corey", "Leviathan Wakes", "James S. A. Corey"],
    ["Leviathan Wakes (The Expanse, Book 1)", "James S. A. Corey", "Leviathan Wakes: Expanse #1", null],
    ["Leviathan Wakes (The Expanse #1)", "James S. A. Corey", "Leviathan Wakes (Expanse Novels #1)", "James S. A. Corey"],
    ["Frankenstein", "Mary Shelley", "Frankenstein: The 1818 Text", "Mary Shelley"],
    ["Star Wars - Heir to the Empire", "Timothy Zahn", "Heir to the Empire", "Timothy Zahn"],
  ])("matches %s by %s with %s by %s", (title, creator, otherTitle, otherCreator) => {
    const [a, b] = [{ title, creator }, { title: otherTitle, creator: otherCreator }];

    expect([isLikelySameBook(a, b), isLikelySameBook(b, a)]).toEqual([true, true]);
  });

  it.each([
    ["Monster Blood", STINE, "Monster Blood II", STINE],
    ["The Haunted Mask", STINE, "The Haunted Mask 2", STINE],
    ["The Stranger", "Albert Camus", "The Stranger", "Harlan Coben"],
    ["Star Wars: Heir to the Empire", "Timothy Zahn", "Star Wars: Dark Force Rising", "Timothy Zahn"],
    ["!!!", null, "???", null],
  ])("keeps %s by %s apart from %s by %s", (title, creator, otherTitle, otherCreator) => {
    const [a, b] = [{ title, creator }, { title: otherTitle, creator: otherCreator }];

    expect([isLikelySameBook(a, b), isLikelySameBook(b, a)]).toEqual([false, false]);
  });
});
