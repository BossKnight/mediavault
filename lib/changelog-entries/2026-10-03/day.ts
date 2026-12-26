import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Smoother adding and a new look",
  sections: {
    APP: {
      new: [
        "New colors in the light and dark themes, and buttons that show when something has saved.",
        "If you leave before saving, “Finish adding” brings your pick back.",
        "When a search finds nothing, it tells you if another section has a match.",
      ],
    },
    TV: {
      new: ["Pick the seasons you own when you add a TV show."],
    },
    GAME: {
      new: ["Game results show their platforms, so you can tell releases with the same name apart."],
    },
  },
};
