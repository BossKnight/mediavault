import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      fixed: ["Searches and barcode lookups no longer wait for minutes when an outside service doesn't answer."],
    },
  },
};
