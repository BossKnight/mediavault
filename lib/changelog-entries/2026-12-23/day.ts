import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Comics, IMDb ratings and a page for every title",
  sections: {
    APP: {
      new: [
        "Movies, TV shows, games and books each have their own section, with a count.",
        "Each title has its own page with its plot, ratings, cast or creators, and your copies and notes.",
        "Wide screens show filters, your list and the details side by side.",
        "The list view shows a cover, year and genre for each title.",
      ],
      fixed: ["Titles you renamed show their new name in the list."],
    },
    MOVIE: {
      new: ["Movies show their IMDb rating, main cast and crew. Ratings update every day, and you can sort by them."],
    },
    TV: {
      new: ["TV shows show their IMDb rating, main cast and crew. Ratings update every day, and you can sort by them."],
    },
    COMIC: {
      new: [
        "Single issues and graphic novels have their own section in your vault and wishlist.",
        "Key facts show first appearances, deaths, origins and iconic covers.",
        "Type or paste a comic’s full barcode to find the exact issue.",
        "The list shows each comic’s publisher.",
      ],
    },
  },
};
