import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Visible covers first",
  sections: {
    APP: {
      new: [
        "On phones, the covers you can see in Thumbnails load before the ones further down, and large, sharp screens download smaller ones.",
        "The next titles are ready before you scroll to them.",
      ],
    },
  },
};
