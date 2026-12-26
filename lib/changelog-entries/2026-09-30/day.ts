import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Your catalog is now your vault",
  sections: {
    APP: {
      new: ["The page for things you own is now called Vault. Old links still work."],
      fixed: ["Screen readers announce ratings, errors and the selected section."],
    },
    BOOK: {
      fixed: ["Book covers load properly."],
    },
  },
};
