import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    GAME: {
      new: [
        "Games show their ESRB rating and Metacritic score for the platform you own, wherever they’re known.",
        "ESRB ratings, scores, developers and publishers fill in automatically. Games you already have get what’s missing in the daily check.",
      ],
    },
  },
};
