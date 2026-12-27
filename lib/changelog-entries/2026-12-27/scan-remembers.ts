import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Scanning remembers your choice",
  sections: {
    APP: {
      new: [
        "Scan barcodes opens on the type you scanned last. For movies, TV shows and games it also remembers the format or platform, and says when it’s from last time.",
      ],
    },
  },
};
