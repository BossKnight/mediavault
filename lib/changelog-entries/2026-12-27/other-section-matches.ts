import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Search points to other sections",
  sections: {
    APP: {
      new: [
        "When a search finds nothing in one section, it shows where else you have matches, such as “2 in Games”. Press one to go there with the same search.",
      ],
      fixed: ["The details box no longer sits empty beside a search or filter that finds nothing."],
    },
  },
};
