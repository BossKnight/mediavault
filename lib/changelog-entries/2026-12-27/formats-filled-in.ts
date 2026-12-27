import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Formats filled in",
  sections: {
    BOOK: {
      new: ["Scanning a book fills in its format when its listing or barcode settles it. Otherwise it's left for you to choose."],
    },
    COMIC: {
      new: ["Adding a comic fills in single issue, trade paperback or hardcover when its listing says so."],
    },
    MANGA: {
      new: ["Adding a manga fills in paperback, hardcover or box set when its listing says so."],
    },
  },
};
