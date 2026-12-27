import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "A new Edit window for books",
  sections: {
    BOOK: {
      new: [
        "Editing a book opens a wide window with Main, Details, Personal, Cover and Plot tabs, and Previous and Next to move through your books. On a phone it fills the screen.",
        "Record a book’s subtitle, every author, its illustrators, genres and subjects. Books are filed under the first author listed. Automatic updates won’t change what you type.",
        "Each copy has its country, language, edition and translators.",
        "Books with an ISBN get their language, country and translators automatically, wherever they’re known. Books you already have get them in the daily check.",
        "Search finds a book by any of its authors.",
      ],
    },
  },
};
