import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    TV: {
      fixed: ["Scanning a set you already list without a season now saves its season to that copy, instead of dropping it."],
    },
  },
};
