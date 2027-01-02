import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Faster covers",
  sections: {
    APP: {
      new: [
        "Covers in Thumbnails and on a phone’s details page download less, so they appear sooner.",
        "When cast, crew, creators or episodes can’t load, “Try again” loads them without leaving the page.",
      ],
      fixed: [
        "“Do I own it?” no longer offers “Try again” for an incomplete barcode, which could never work. The cursor returns to the number you typed so you can correct it.",
      ],
    },
    MOVIE: {
      new: ["“In your vault” comes before the plot, so your rating and copies stay in place while the cast loads."],
    },
    TV: {
      new: ["“In your vault” comes before the episodes, so your rating and copies stay in place while those load."],
    },
  },
};
