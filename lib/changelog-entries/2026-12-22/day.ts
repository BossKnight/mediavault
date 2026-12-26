import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Track every copy you own",
  sections: {
    APP: {
      new: [
        "Record each copy of a title separately, with its own format, edition and seasons.",
        "Adding a title you already own offers to add another copy.",
        "Fix a wrong title or cover yourself in Edit.",
        "Your vault and wishlist open faster.",
      ],
      fixed: [
        "Search finds titles by the name you gave them.",
        "Scanning books no longer uses up the lookups for discs and games.",
      ],
    },
  },
};
