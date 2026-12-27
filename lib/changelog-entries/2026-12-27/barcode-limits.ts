import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      fixed: [
        "Add item tells you right away when a barcode is incomplete, instead of using up a lookup.",
        "Scanning discs and games too quickly asks you to wait a minute, instead of sometimes saying lookups have run out for today.",
        "When comic and manga lookups reach their limit, the message says how long to wait.",
      ],
    },
  },
};
