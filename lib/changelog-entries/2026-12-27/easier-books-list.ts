import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    BOOK: {
      new: [
        "List view gives titles more room, and each author’s name stands out on their first book.",
        "On phones, series, year and genre share one line under the title, so more books fit on the screen.",
      ],
      fixed: ["The Genre column is no longer cut off on laptops, and titles stay in view when a small tablet’s list scrolls sideways."],
    },
    APP: {
      new: ["In the Books, Comics and Manga lists, column headings stay at the top as you scroll, and show an arrow when you point at them."],
    },
  },
};
