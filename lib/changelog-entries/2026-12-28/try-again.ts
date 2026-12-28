import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      fixed: ["When a page can’t load, Try again now loads it again. Before, the button did nothing."],
    },
  },
};
