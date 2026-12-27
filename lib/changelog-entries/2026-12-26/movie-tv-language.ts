import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    MOVIE: { new: ["Details show the movie’s language and the countries it was made in."] },
    TV: { new: ["Details show the show’s language and the countries it was made in."] },
  },
};
