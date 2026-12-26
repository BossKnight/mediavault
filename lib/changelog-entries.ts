import type { ChangelogEntry } from "@/lib/changelog";

/**
 * Every update people can notice, newest first. Say what they can now do, in
 * plain words, and leave out internal work. Anyone may read these, so no
 * personal or security details.
 */
export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: "add-by-hand",
    date: "2026-12-25",
    title: "Add items that search can’t find",
    added: [
      "Add something search doesn’t list, such as a Super Game Boy. Choose “Add item”, search for it, then choose “Add it by hand” below the results.",
      "Type its title, year, platform or format, and edition, and use your own photo as the cover.",
      "Automatic updates never change an item you added by hand.",
    ],
  },
  {
    id: "novelist-memoirs",
    date: "2026-12-25",
    title: "Novelists’ memoirs are non-fiction",
    sections: ["BOOK"],
    changed: [
      "A memoir by a novelist, such as Stephen King’s On Writing, is now labeled non-fiction. For one already in your vault, use “Refresh details”.",
    ],
  },
  {
    id: "goosebumps-numbers",
    date: "2026-12-25",
    title: "Goosebumps book numbers",
    sections: ["BOOK"],
    added: [
      "Goosebumps books show their number in the list and in their details, such as “Goosebumps #21” or “Give Yourself Goosebumps #10”.",
    ],
  },
  {
    id: "fiction-filter",
    date: "2026-12-25",
    title: "Fiction and non-fiction books",
    sections: ["BOOK"],
    added: [
      "Show only fiction or only non-fiction in your vault’s Books section.",
      "Books are labeled automatically. Use Edit to correct one, or to choose for a book marked “Not set”.",
    ],
  },
  {
    id: "exact-game-versions",
    date: "2026-12-25",
    title: "Find the exact game you own",
    sections: ["GAME"],
    added: [
      "Search, scan and import now look in a second game catalog, IGDB, so more games turn up, such as Outlaw Golf: Holiday Golf.",
      "A game sold under another title in Japan is listed on its own, with its Japanese box, or no cover when that box isn’t available: search for “Mother 2” to add it instead of EarthBound.",
    ],
    changed: [
      "Game results show the box cover, up to six platforms and the full title, and exact matches come first.",
      "Scanning a game fills in its platform when the barcode says which it is.",
      "When a scanned game could be several versions, Add item lists them for you to pick from, with your platform’s first.",
    ],
  },
  {
    id: "books-by-author",
    date: "2026-12-25",
    title: "Books sorted by author",
    sections: ["BOOK"],
    added: [
      "Books now open sorted by the author’s last name, with each author’s name above their books.",
      "Search finds books by author as well as title.",
      "The list view shows each book’s author.",
    ],
    changed: [
      "Goosebumps books stay together in numbered order: the original series, then Give Yourself Goosebumps, then Series 2000.",
    ],
  },
  {
    id: "own-photos",
    date: "2026-12-25",
    title: "Use your own photos",
    added: [
      "Take a photo or upload an image from Edit, then crop and rotate it without leaving the app.",
      "Use any photo as the cover, in lists too, or go back to the original.",
      "Swipe through an item’s photos on its page, or use the arrows.",
    ],
  },
  {
    id: "add-item-scan-on-phones",
    date: "2026-12-25",
    title: "Simpler Add item on computers",
    changed: [
      "“Scan barcode” in Add item now shows only on phones and tablets. On a computer, use “Scan barcodes” in your vault.",
    ],
  },
  {
    id: "famicom",
    date: "2026-12-25",
    title: "Famicom and Super Famicom",
    sections: ["GAME"],
    added: [
      "Famicom and Super Famicom are now platforms of their own, offered beside NES and SNES when you add or edit a game.",
      "Import lists accept both names.",
    ],
  },
  {
    id: "book-years",
    date: "2026-12-25",
    title: "Years for books added by title",
    sections: ["BOOK"],
    fixed: [
      "Books added or imported by title now get the year they first came out.",
      "Books already saved without a year get one in the daily check for missing details.",
    ],
  },
  {
    id: "whats-new",
    date: "2026-12-25",
    title: "See what’s new",
    added: ["This page lists every update to MediaVault. Open it from “What’s new” at the top of any page."],
  },
  {
    id: "missing-details",
    date: "2026-12-25",
    title: "Missing details fill themselves in",
    added: [
      "Blank covers, plots and genres are looked up every day, in every section.",
      "Books, comics and manga also get missing release dates and creators.",
      "Only blanks are filled. Anything already saved stays as it is.",
    ],
  },
  {
    id: "smarter-title-order",
    date: "2026-12-25",
    title: "Smarter title order",
    added: [
      "Books in a series can stay together. The Lord of the Rings follows The Hobbit, and you can set the series for other books in Edit.",
      "Remakes and reboots come after the original series.",
      "Stand-up shows are filed under the comic’s name.",
      "Godzilla films are grouped by era, with the American films last.",
    ],
    fixed: ["Numbers in titles sort by value, so 8 Mile comes before 21 Jump Street."],
  },
  {
    id: "older-books",
    date: "2026-12-25",
    title: "Scan older books",
    sections: ["BOOK"],
    added: [
      "The scanner reads the barcodes on older paperbacks, then asks you to confirm the title.",
      "No barcode? Choose “Read a printed ISBN” and point the camera at the copyright page.",
      "You can type the 9-digit numbers printed in books from before ISBNs, and add an X to the end of an ISBN.",
      "A book with no cover of its own borrows one from another printing.",
    ],
    fixed: [
      "Scanned books keep their subtitle.",
      "Searching for a very short title, such as It, now works.",
    ],
  },
  {
    id: "pokemon-versions",
    date: "2026-12-25",
    title: "Each Pokémon version is its own game",
    sections: ["GAME"],
    added: [
      "Versions sold separately, such as Pokémon X and Pokémon Y, are now separate games with their own covers and plots.",
    ],
  },
  {
    id: "already-owned-scans",
    date: "2026-12-25",
    title: "See what you own as you scan",
    added: [
      "Scanning a barcode that is already in your vault says “You own this” and shows which copy.",
      "If you own the title in another copy, the scan tells you that too.",
      "Wishlist items can record the format you want.",
    ],
  },
  {
    id: "game-box-covers",
    date: "2026-12-25",
    title: "Box covers for games",
    sections: ["GAME"],
    added: [
      "Games show their box cover instead of wide promo art, wherever a match is found.",
      "Games you already added get theirs automatically.",
    ],
  },
  {
    id: "manga",
    date: "2026-12-25",
    title: "A section for manga",
    sections: ["MANGA"],
    added: [
      "Manga has its own section in your vault and wishlist, with one entry per series.",
      "Tap the volumes you own, or select a whole range at once.",
      "Each series shows which released volumes you are missing.",
      "Scanning a volume adds it to the series you already have.",
    ],
  },
  {
    id: "better-search",
    date: "2026-12-24",
    title: "Better search results",
    added: ["Adult movies and TV shows can be found by title, and are labeled in the results."],
    changed: [
      "Comics whose series matches your search come first.",
      "Graphic novels are labeled in comic search results.",
      "“Add another” starts with an empty search.",
    ],
  },
  {
    id: "movie-series",
    date: "2026-12-24",
    title: "Movie series stay together",
    sections: ["MOVIE"],
    added: [
      "Sorting by title keeps each series in release order, with spin-offs and crossovers after the main films.",
      "If a movie sorts with the wrong series, you can fix it in Edit.",
    ],
    changed: ["Every section now ignores “The”, “A” and “An” at the start of a title when sorting."],
  },
  {
    id: "focus-on-collection",
    date: "2026-12-24",
    title: "Focused on your collection",
    changed: [
      "Status and the “Try next” suggestions are gone, so the app sticks to what you own and what you want.",
    ],
  },
  {
    id: "scan-a-shelf",
    date: "2026-12-24",
    title: "Scan a whole shelf",
    added: [
      "“Scan barcodes” saves each barcode as the camera reads it, so you can keep going without waiting.",
      "Titles are looked up afterwards. Add the exact matches together and check the rest.",
    ],
    fixed: ["Opening the scanner on a phone no longer brings up the keyboard over the camera."],
  },
  {
    id: "import-a-list",
    date: "2026-12-24",
    title: "Import a list",
    added: [
      "Add up to 500 titles at once from a CSV file, a text file or pasted text.",
      "Clear matches are ready to add. Anything uncertain waits for you to check.",
      "Importing the same list again adds nothing twice.",
    ],
  },
  {
    id: "tap-seasons",
    date: "2026-12-24",
    title: "Pick seasons by tapping",
    sections: ["TV"],
    changed: ["Choose the seasons in a copy by tapping them instead of typing numbers."],
  },
  {
    id: "password-reset",
    date: "2026-12-24",
    title: "Reset a forgotten password",
    added: ["“Forgot password?” on the sign-in page emails you a link to choose a new one."],
  },
  {
    id: "filters-and-covers",
    date: "2026-12-24",
    title: "Filters, bigger covers and faster browsing",
    added: [
      "Filter games by platform, and movies and TV shows by format.",
      "On a computer, details open in a panel beside your list.",
      "More titles load as you scroll.",
    ],
    changed: [
      "The thumbnail view shows only covers, all one size and in higher quality.",
      "Switching between views is much faster in large collections.",
    ],
    fixed: ["Going back from a title returns you to the same place in the list."],
  },
  {
    id: "item-pages",
    date: "2026-12-23",
    title: "A page for every title",
    added: [
      "Each title has its own page with its plot, ratings, cast or creators, and your copies and notes.",
      "Wide screens show filters, your list and the details side by side.",
    ],
  },
  {
    id: "comics",
    date: "2026-12-23",
    title: "A section for comics",
    sections: ["COMIC"],
    added: [
      "Single issues and graphic novels have their own section in your vault and wishlist.",
      "Key facts show first appearances, deaths, origins and iconic covers.",
      "Type or paste a comic’s full barcode to find the exact issue.",
      "The list shows each comic’s publisher.",
    ],
  },
  {
    id: "imdb-ratings",
    date: "2026-12-23",
    title: "IMDb ratings, cast and crew",
    sections: ["MOVIE", "TV"],
    added: [
      "Movies and TV shows show their IMDb rating, main cast and crew.",
      "Ratings update every day, and you can sort by them.",
    ],
  },
  {
    id: "separate-sections",
    date: "2026-12-23",
    title: "One section at a time",
    changed: [
      "Movies, TV shows, games and books each have their own section, with a count.",
      "The list view shows a cover, year and genre for each title.",
    ],
    fixed: ["Titles you renamed show their new name in the list."],
  },
  {
    id: "copies",
    date: "2026-12-22",
    title: "Track every copy you own",
    added: [
      "Record each copy of a title separately, with its own format, edition and seasons.",
      "Adding a title you already own offers to add another copy.",
      "Fix a wrong title or cover yourself in Edit.",
    ],
    changed: ["Your vault and wishlist open faster."],
    fixed: [
      "Search finds titles by the name you gave them.",
      "Scanning books no longer uses up the lookups for discs and games.",
    ],
  },
  {
    id: "smoother-adding",
    date: "2026-10-03",
    title: "Smoother adding and a new look",
    added: [
      "If you leave before saving, “Finish adding” brings your pick back.",
      "When a search finds nothing, it tells you if another section has a match.",
      "Game results show their platforms, so you can tell releases with the same name apart.",
      "Pick the seasons you own when you add a TV show.",
    ],
    changed: ["New colors in the light and dark themes, and buttons that show when something has saved."],
  },
  {
    id: "list-view",
    date: "2026-10-02",
    title: "List view",
    added: [
      "Switch between thumbnails and a list. Your choice is remembered.",
      "One title can have several formats or platforms.",
    ],
  },
  {
    id: "book-covers",
    date: "2026-09-30",
    title: "Your catalog is now your vault",
    changed: ["The page for things you own is now called Vault. Old links still work."],
    fixed: [
      "Book covers load properly.",
      "Screen readers announce ratings, errors and the selected section.",
    ],
  },
  {
    id: "wishlist-and-books",
    date: "2026-08-25",
    title: "Wishlist, books and barcode scanning",
    added: [
      "Keep a wishlist of things you want, separate from what you own.",
      "Add books to your collection.",
      "Scan or type a barcode or ISBN to add something without searching for it.",
    ],
  },
];
