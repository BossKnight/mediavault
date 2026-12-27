import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    BOOK: {
      fixed: ["Book title searches stall less often. When Open Library is slow, MediaVault asks it a second time."],
    },
  },
};
