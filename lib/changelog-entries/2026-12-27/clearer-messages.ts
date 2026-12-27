import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      fixed: [
        "Adding an item while searching no longer says your filters hide it when the list shows it.",
        "The Pages field tells you right away when a number is too high to save.",
      ],
    },
  },
};
