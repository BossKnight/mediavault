import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    BOOK: {
      new: [
        "When a scanned or typed ISBN matches a book you added by title, Add Item goes straight to “Save to your copy”. Choose “Add as a separate book” if yours is another printing.",
      ],
    },
  },
};
