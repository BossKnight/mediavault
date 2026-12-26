import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    MOVIE: {
      new: [
        "Details show the studio, duration, full release date and US audience rating, under the movie’s backdrop art. Movies you already have get these from the daily check over the next few days.",
      ],
    },
    TV: {
      new: [
        "Details show the network, episode length, premiere date and US audience rating, whether the series has ended or is returning, and its backdrop art. Shows you already have get these from the daily check over the next few days.",
      ],
    },
  },
};
