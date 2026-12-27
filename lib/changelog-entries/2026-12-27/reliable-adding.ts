import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      new: ["When some lines of an import can’t be read, you can continue with the others."],
      fixed: [
        "An import tells you which line has a season or year it can’t read, or a quote mark that never closes, instead of leaving out details or titles.",
        "Trying again after a lost connection no longer adds the same copy twice.",
        "A barcode you removed from your scans can be scanned again.",
        "A long list keeps loading after its last title was deleted on another device.",
        "A series keeps the order you chose while you search or filter.",
      ],
    },
    TV: {
      fixed: ["Scanning reads seasons written as “Season One” or “Seasons 1 & 2”."],
    },
  },
};
