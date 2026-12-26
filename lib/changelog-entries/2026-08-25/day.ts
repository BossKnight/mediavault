import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Wishlist, books and barcode scanning",
  sections: {
    APP: {
      new: [
        "Keep a wishlist of things you want, separate from what you own.",
        "Scan or type a barcode or ISBN to add something without searching for it.",
      ],
    },
    BOOK: {
      new: ["Add books to your collection."],
    },
  },
};
