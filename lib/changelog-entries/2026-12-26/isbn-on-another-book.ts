import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    BOOK: {
      new: ["Edit tells you when another book in your vault already has the ISBN you type, so a book isn’t kept twice."],
    },
  },
};
