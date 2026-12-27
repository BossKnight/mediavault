import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      fixed: [
        "Editing an item's copies no longer erases one you added on another device. You're asked to reload first.",
      ],
    },
  },
};
