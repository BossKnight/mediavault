import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Exact games, book sorting and your own photos",
  sections: {
    APP: {
      new: [
        "This What’s new page lists every update to MediaVault. Open it from the top of any page.",
        "Take a photo or upload an image from Edit, then crop and rotate it without leaving the app.",
        "Use any photo as the cover, in lists too, or go back to the original. Swipe through an item’s photos on its page, or use the arrows.",
        "Add something search doesn’t list, such as a Super Game Boy. Choose “Add item”, search for it, then choose “Add it by hand” below the results.",
        "Type a hand-added item’s title, year, platform or format, and edition, and use your own photo as the cover. Automatic updates never change it.",
        "Blank covers, plots and genres are looked up every day, in every section. Only blanks are filled. Anything already saved stays as it is.",
        "Scanning a barcode that is already in your vault says “You own this” and shows which copy. If you own the title in another copy, the scan tells you that too.",
        "Wishlist items can record the format you want.",
        "“Scan barcode” in Add item now shows only on phones and tablets. On a computer, use “Scan barcodes” in your vault.",
      ],
      fixed: ["Numbers in titles sort by value, so 8 Mile comes before 21 Jump Street."],
    },
    MOVIE: {
      new: [
        "Remakes and reboots come after the original series.",
        "Stand-up shows are filed under the comic’s name.",
        "Godzilla films are grouped by era, with the American films last.",
      ],
    },
    TV: {
      new: [
        "Sorting by title keeps shows with the same name together, oldest first, such as the 1987 and 2003 Teenage Mutant Ninja Turtles.",
        "Some related shows with different names stay together too: The Adventures of Super Mario Bros. 3 now follows The Super Mario Bros. Super Show!",
        "If a show sorts in the wrong place, set its series, and its place in it, in Edit.",
      ],
    },
    GAME: {
      new: [
        "Search, scan and import now look in a second game catalog, IGDB, so more games turn up, such as Outlaw Golf: Holiday Golf.",
        "A game sold under another title in Japan is listed on its own, with its Japanese box, or no cover when that box isn’t available: search for “Mother 2” to add it instead of EarthBound.",
        "Pokémon versions sold separately, such as Pokémon X and Pokémon Y, are now separate games with their own covers and plots.",
        "Famicom and Super Famicom are now platforms of their own, offered beside NES and SNES. Import lists accept both names.",
        "Sorted by title, games in a series stay together in the order they first came out, so Halo: Combat Evolved comes before Halo 2. Remakes follow the originals, and spin-off lines such as Mario Kart stay separate.",
        "If a game sorts with the wrong series, correct its series or place in Edit.",
        "Game results show the box cover, up to six platforms and the full title, and exact matches come first.",
        "Scanning a game fills in its platform when the barcode says which it is.",
        "When a scanned game could be several versions, Add item lists them for you to pick from, with your platform’s first.",
        "Scanning finds a game even when the shop’s name for it has extra words, such as a company’s name.",
      ],
    },
    BOOK: {
      new: [
        "Books now open sorted by the author’s last name, with each author’s name above their books. The list view shows authors too.",
        "Search finds books by author as well as title.",
        "Show only fiction or only non-fiction. Books are labeled automatically, and memoirs by novelists, such as Stephen King’s On Writing, count as non-fiction.",
        "If a memoir already in your vault has the wrong label, use “Refresh details”. Use Edit to correct any book’s label, or to choose one for a book marked “Not set”.",
        "Books in a series can stay together. The Lord of the Rings follows The Hobbit, and you can set the series for other books in Edit.",
        "Goosebumps books stay together in numbered order and show their number, such as “Goosebumps #21”. The original series comes first, then Give Yourself Goosebumps, then Series 2000.",
        "The scanner reads the barcodes on older paperbacks, then asks you to confirm the title.",
        "No barcode? Choose “Read a printed ISBN” and point the camera at the copyright page.",
        "You can type the 9-digit numbers printed in books from before ISBNs, and add an X to the end of an ISBN.",
        "A book with no cover of its own borrows one from another printing.",
        "Missing release dates and authors are filled in every day.",
      ],
      fixed: [
        "Books added or imported by title now get the year they first came out. Those already saved without a year get one in the daily check for missing details.",
        "Scanned books keep their subtitle.",
        "Searching for a very short title, such as It, now works.",
      ],
    },
    COMIC: {
      new: ["Missing release dates and creators are filled in every day."],
    },
    MANGA: {
      new: [
        "Manga has its own section in your vault and wishlist, with one entry per series.",
        "Tap the volumes you own, or select a whole range at once.",
        "Each series shows which released volumes you are missing.",
        "Scanning a volume adds it to the series you already have.",
        "Missing release dates and creators are filled in every day.",
      ],
    },
  },
};
