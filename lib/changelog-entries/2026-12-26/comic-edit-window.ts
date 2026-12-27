import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Characters and a new Edit window for comics and manga",
  sections: {
    COMIC: {
      new: [
        "Comics list their five main characters, with the rest under Show all. Those you already have are filled in by the daily check, wherever they’re known.",
        "A collection missing its penciller, inker, colorist or letterer gets them from the issues it collects.",
        "Editing a comic opens a wide window with Main, Details, Personal, Cover and Plot tabs. Correct its issue number, title, dates, publisher, creators, characters and genres. Automatic updates won’t change what you type.",
        "Each copy has its barcode, variant letter, pages and language.",
        "Give several series the same series group to list them together, such as every Ninja Turtles comic.",
      ],
    },
    MANGA: {
      new: [
        "Manga list their five main characters, with the rest under Show all.",
        "Editing a manga opens the same window as comics, with your volumes on the Main tab.",
        "Series groups list several manga together under one name.",
      ],
    },
  },
};
