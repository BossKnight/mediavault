import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    GAME: {
      fixed: [
        "Different games that share a title are listed apart when they came out more than five years from each other, such as Clue on SNES and on PC.",
        "Import asks which one you own when a game has its own version for your platform, such as Minecraft: PlayStation 3 Edition.",
        "Search and import understand short platform names in a title, such as Minecraft: PS3 Edition.",
        "Games no longer get an HD in their title that isn't on the box, such as You Don't Know Jack.",
      ],
    },
    BOOK: {
      fixed: ["Searching for a book with a dash in its title, such as Goosebumps - Ghost Camp, now finds it."],
    },
  },
};
