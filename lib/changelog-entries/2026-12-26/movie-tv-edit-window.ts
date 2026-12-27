import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "A new Edit window for movies and TV",
  sections: {
    MOVIE: {
      new: [
        "Editing a movie opens a wide window with Movie, Edition, Personal, Cover and Plot tabs, and Previous and Next to move through your movies. On a phone it fills the screen.",
        "Correct the release date, length, audience rating, language, countries, studios, genres, original title and tagline. Automatic updates won’t change what you type.",
        "Add an English title, a short outline of the story, and each copy’s barcode.",
        "Details show the tagline, and the original title when it’s different. Search finds a movie by its original or English title too.",
      ],
    },
    TV: {
      new: [
        "Editing a show opens a wide window with Show, Edition, Personal, Cover and Plot tabs, and Previous and Next to move through your shows. On a phone it fills the screen.",
        "Correct the premiere date, episode length, audience rating, language, countries, studios, genres, original title and tagline, and whether the series has ended or is returning. Automatic updates won’t change what you type.",
        "Add an English title, a short outline of the story, and each copy’s barcode.",
        "Details show the tagline, and the original title when it’s different. Search finds a show by its original or English title too.",
      ],
    },
  },
};
