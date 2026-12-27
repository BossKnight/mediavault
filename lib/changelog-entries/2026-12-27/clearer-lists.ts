import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Clearer lists",
  sections: {
    APP: {
      new: [
        "List view is easier to scan: each format or platform has its own label, lines between titles are lighter, and phones fit more titles on the screen.",
        "Titles respond when you point at or tap them, and the one that’s open is marked at its edge.",
      ],
      fixed: [
        "The list no longer jumps down and back while a search or filter updates.",
        "The loading page matches List view when that’s the view you use.",
      ],
    },
  },
};
