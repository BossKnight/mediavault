import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    MANGA: {
      new: ["When a barcode only leads to the series, MediaVault asks which volume it is."],
      fixed: ["More manga are found by barcode or ISBN, such as Initial D and Gushing Over Magical Girls, in the edition from the right publisher."],
    },
  },
};
