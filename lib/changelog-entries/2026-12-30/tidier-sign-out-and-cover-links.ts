import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      new: [
        "Signing out clears your recent barcodes and any item you hadn’t finished adding from that device.",
        "A cover link you paste has to start with https://, so browsers can always show it.",
      ],
    },
  },
};
