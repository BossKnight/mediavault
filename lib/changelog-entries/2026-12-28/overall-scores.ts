import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    GAME: {
      new: [
        "Games without a Metacritic score for each platform show the overall one, such as “97 out of 100 overall”.",
      ],
    },
  },
};
