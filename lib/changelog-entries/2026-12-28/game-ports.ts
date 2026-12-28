import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Game ports in search",
  sections: {
    GAME: {
      fixed: [
        "Search and import no longer leave out platforms a game was ported to, such as Command & Conquer on Nintendo 64.",
        "Import finds games listed with a year after the title, such as Deal or No Deal (2006).",
      ],
    },
  },
};
