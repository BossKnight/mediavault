import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    GAME: {
      fixed: [
        "Some games showed the wrong ESRB rating, such as AO for Deadpool. Automatic ratings are looked up again over the next two daily checks, and any you picked stay.",
        "A Metacritic score is now for the platform you own. If your version was never scored, none shows.",
      ],
    },
  },
};
