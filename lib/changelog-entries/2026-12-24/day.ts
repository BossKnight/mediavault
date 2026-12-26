import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Shelf scanning, list import and filters",
  sections: {
    APP: {
      new: [
        "“Scan barcodes” saves each barcode as the camera reads it, so you can scan a whole shelf without waiting.",
        "Scanned titles are looked up afterwards. Add the exact matches together and check the rest.",
        "Import up to 500 titles at once from a CSV file, a text file or pasted text. Clear matches are ready to add, and anything uncertain waits for you to check.",
        "Importing the same list again adds nothing twice.",
        "On a computer, details open in a panel beside your list.",
        "More titles load as you scroll, and switching between views is much faster in large collections.",
        "The thumbnail view shows only covers, all one size and in higher quality.",
        "Every section now ignores “The”, “A” and “An” at the start of a title when sorting.",
        "“Add another” starts with an empty search.",
        "Status and the “Try next” suggestions are gone, so the app sticks to what you own and what you want.",
        "“Forgot password?” on the sign-in page emails you a link to choose a new one.",
      ],
      fixed: [
        "Going back from a title returns you to the same place in the list.",
        "Opening the scanner on a phone no longer brings up the keyboard over the camera.",
      ],
    },
    MOVIE: {
      new: [
        "Sorting by title keeps each series in release order, with spin-offs and crossovers after the main films.",
        "If a movie sorts with the wrong series, you can fix it in Edit.",
        "Filter movies by format.",
        "Adult movies can be found by title, and are labeled in the results.",
      ],
    },
    TV: {
      new: [
        "Choose the seasons in a copy by tapping them instead of typing numbers.",
        "Filter TV shows by format.",
        "Adult TV shows can be found by title, and are labeled in the results.",
      ],
    },
    GAME: {
      new: ["Filter games by platform."],
    },
    COMIC: {
      new: [
        "Comics whose series matches your search come first.",
        "Graphic novels are labeled in search results.",
      ],
    },
  },
};
