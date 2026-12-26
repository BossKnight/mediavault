import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    BOOK: {
      new: [
        "Books with a series and number in the title, such as “(The Expanse, Book 1)”, are kept together in number order. This works for scanned books and ones you add yourself.",
        "Titles show just the book’s own name, with its series and number under it in List and on its own page, so “Goosebumps - Ghost Camp” is now “Ghost Camp”.",
        "The newer Goosebumps books have their place and number too: HorrorLand, Hall of Horrors, Most Wanted and SlappyWorld follow Series 2000.",
        "Books with several authors are filed under the first one.",
      ],
      fixed: [
        "Goosebumps books sort by number however the title is written, so The Barking Ghost is #32 and The Haunted Mask 2 is #36.",
      ],
    },
  },
};
