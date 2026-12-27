import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Edit seasons and episodes",
  sections: {
    TV: {
      new: [
        "Edit a season's name, number, date, cover and plot, or an episode's titles, number, date, length and plot. Your version stays when details refresh.",
        "Give each season and episode you own its own star rating.",
        "An open season shows its poster.",
      ],
    },
  },
};
