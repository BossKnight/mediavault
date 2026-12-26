import type { ChangelogDay } from "@/lib/changelog";

/**
 * Every update people can notice, one entry per day, newest first. Say what
 * they can now do, in plain words, and leave out internal work. Anyone may
 * read these, so no personal or security details.
 */
export const CHANGELOG_ENTRIES: ChangelogDay[] = [
  {
    date: "2026-12-26",
    title: "Real game boxes, more ways to filter, and richer details",
    sections: {
      APP: {
        new: [
          "What’s new has one entry for each day, grouped by section, with new features and fixes listed apart. Each day’s entry appears after midnight Pacific time.",
          "Narrow your vault or wishlist by genre or release date, as well as by platform, format, author or series. Choose which from the menu above the list, or from “Filters” on phones.",
          "Use several filters at once. Each one shows as a tag above your titles, with a button to remove it, and the counts follow what you’ve chosen.",
          "Your vault and wishlist now open sorted by title instead of recently added. Books still open sorted by author. “Recently added” is still in the sort menu.",
          "Choose where any title sorts. Press Edit and type a sort title, such as “Cloverfield 2” for 10 Cloverfield Lane. You’ll see which titles it goes between before you save, and the title you see stays the same.",
          "Release dates are listed by decade. Open one to choose a single year.",
          "Search the platform, genre, author or series list, and sort it from A to Z or by count.",
          "Add or change the plot of anything in your collection. Press Edit and type it under Plot, or under Description for games. Automatic updates won’t change what you type.",
          "Plots added or refreshed from now on are one short paragraph, and most wording about the edition is left out.",
        ],
        fixed: [
          "Copies or volumes saved to one title from two devices at the same moment are now all kept.",
        ],
      },
      MOVIE: {
        new: [
          "Sorted by title, the main Star Wars films run in episode order, I to IX, with spin-offs after them. Other series stay in release order.",
          "Crew is listed by job, with everyone who shared a job together, such as Writers or Producers.",
        ],
      },
      TV: {
        new: [
          "Crew is listed by job, with everyone who shared a job together, such as Writers or Producers.",
        ],
      },
      GAME: {
        new: [
          "Platforms show their full names, such as PlayStation 4 and Nintendo Switch. Searching the platform list for “PS4” still works.",
          "Games show the real box for the platform you own, whole and in its true shape, from wide Nintendo 64 boxes to square PlayStation cases. With all games on screen, boxes line up at one height.",
          "Pick a platform and every game shows that platform’s box. A game you own on several has each box on its page.",
          "Prefer another version or region’s box? Press Edit, open the Cover tab, then “Choose box”. You can also go back to the old cover, and a cover or photo you chose yourself is never replaced.",
          "Boxes are looked up once a day, so a new game shows its usual cover first. A game with no box on file keeps that cover.",
          "Scanning finds games made for one platform, such as Minecraft: Wii U Edition. If the barcode doesn’t say which version you have, pick it from a list.",
          "Details sit over a faded version of the cover, with a badge for each platform you own the game on.",
          "See the full release date, publisher and developer, wherever they’re known. Games you already have get a missing publisher or developer in the daily check.",
          "Games show their ESRB rating and Metacritic score, wherever they’re known. Both fill in automatically, with the games you already have done in the daily check.",
          "Editing a game opens a wide window with Main, Personal, Cover and Description tabs. On a phone it fills the screen.",
          "Move through your games with Previous and Next without closing Edit.",
          "Choose a copy’s platform from one menu that lists them all.",
          "Record whether each copy is loose, complete in box (CIB) or new, whether it has its box and manual, its region and its barcode.",
          "Correct a game’s release date, developer, publisher, genres, description or ESRB rating. Automatic updates won’t change what you type.",
        ],
        fixed: [
          "Games without a release date now get one in the daily check, when it’s known.",
          "Sorted by title, Forza Horizon games come after every Forza Motorsport game, and Dragon Quest Builders and Heroes after the main Dragon Quest games.",
          "Originals such as Dragon Quest III and Tetris no longer sort as remakes, while Resident Evil 3 (2020) and Final Fantasy VII Remake Intergrade now do.",
        ],
      },
      BOOK: {
        new: [
          "On computers, List shows books as a table: author, title, ISBN, format, pages, publisher, publication date and genre. Choose a heading to sort by it, and again to turn the order around. The pencil opens Edit.",
          "Cards is a new view between Thumbnails and List, with each book’s cover, author, ISBN, publisher and year.",
          "Choose an author from the list to see only their books. Authors are filed by last name, and you can combine one with fiction or non-fiction.",
          "Genres come from a short list, such as Horror, Science fiction or Classics.",
          "Books with an ISBN show their publisher, page count and publication date. These fill in automatically, usually within a day, or right away with “Refresh details”.",
          "No ISBN saved? Type it in Edit, and saving looks up the rest. You can also type any of these details yourself, and automatic updates won’t change them.",
          "Two copies of a book from different printings each keep their own details.",
        ],
        fixed: [
          "Scanning a book you added by title now offers to save the ISBN to that book, instead of adding it a second time.",
        ],
      },
      COMIC: {
        new: [
          "On computers, List shows comics as a table: series, issue, publisher and release date. Choose a heading to sort by it, and again to turn the order around. The pencil opens Edit.",
          "Cards is a new view with each comic’s cover, series, issue number, release date and publisher.",
          "Sort by series, or choose one from the list to see only its issues.",
          "If a comic is in the wrong series, correct it in Edit.",
          "Goosebumps graphic novels are together as one series, in order.",
          "Details sit over a faded version of the cover, with the issue number beside the title.",
          "See release and cover dates, the publisher’s logo, language, suggested age and page count, wherever they’re known. Comics you already have get these in the daily check.",
          "Creators are listed by job, such as Writer or Colorist.",
          "Record which variant cover you own. Scanning a variant’s barcode picks it for you where possible, or choose it in Edit, or type its name. A chosen cover shows in your vault too.",
        ],
      },
      MANGA: {
        new: [
          "On computers, List shows manga as a table: series, the volumes you own, publisher and release date. Choose a heading to sort by it, and again to turn the order around. The pencil opens Edit.",
          "Cards is a new view with each series’ cover, the volumes you own out of those released, such as 2 of 15, release date and publisher.",
          "Sort by series, and see how many volumes you own of each in the series list.",
          "Details sit over a faded version of the cover, with how many of the released volumes you own beside the title.",
          "See when the first and latest volumes came out, and whether the series is complete. Manga you already have get these in the daily check.",
          "Creators are listed by job, and the plot describes the whole series where possible. Use “Refresh details” to update a plot you already have.",
        ],
      },
    },
  },
  {
    date: "2026-12-25",
    title: "Exact games, book sorting and your own photos",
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
          "If a show sorts in the wrong place, set its series or sort title in Edit.",
        ],
      },
      GAME: {
        new: [
          "Search, scan and import now look in a second game catalog, IGDB, so more games turn up, such as Outlaw Golf: Holiday Golf.",
          "A game sold under another title in Japan is listed on its own, with its Japanese box, or no cover when that box isn’t available: search for “Mother 2” to add it instead of EarthBound.",
          "Pokémon versions sold separately, such as Pokémon X and Pokémon Y, are now separate games with their own covers and plots.",
          "Famicom and Super Famicom are now platforms of their own, offered beside NES and SNES. Import lists accept both names.",
          "Sorted by title, games in a series stay together in the order they first came out, so Halo: Combat Evolved comes before Halo 2. Remakes follow the originals, and spin-off lines such as Mario Kart stay separate.",
          "If a game sorts with the wrong series, correct its series or sort title in Edit.",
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
  },
  {
    date: "2026-12-24",
    title: "Shelf scanning, list import and filters",
    sections: {
      APP: {
        new: [
          "“Scan barcodes” saves each barcode as the camera reads it, so you can scan a whole shelf without waiting.",
          "Scanned titles are looked up afterwards. Add the exact matches together and check the rest.",
          "Import up to 500 titles at once from a CSV file, a text file or pasted text. Clear matches are ready to add, and anything uncertain waits for you to check.",
          "Importing the same list again adds nothing twice.",
          "On a computer, details open in a panel beside your list.",
          "More titles load as you scroll, and switching between views is much faster in large collections.",
          "The thumbnail view shows only covers, all one size and in higher quality.",
          "Every section now ignores “The”, “A” and “An” at the start of a title when sorting.",
          "“Add another” starts with an empty search.",
          "Status and the “Try next” suggestions are gone, so the app sticks to what you own and what you want.",
          "“Forgot password?” on the sign-in page emails you a link to choose a new one.",
        ],
        fixed: [
          "Going back from a title returns you to the same place in the list.",
          "Opening the scanner on a phone no longer brings up the keyboard over the camera.",
        ],
      },
      MOVIE: {
        new: [
          "Sorting by title keeps each series in release order, with spin-offs and crossovers after the main films.",
          "If a movie sorts with the wrong series, you can fix it in Edit.",
          "Filter movies by format.",
          "Adult movies can be found by title, and are labeled in the results.",
        ],
      },
      TV: {
        new: [
          "Choose the seasons in a copy by tapping them instead of typing numbers.",
          "Filter TV shows by format.",
          "Adult TV shows can be found by title, and are labeled in the results.",
        ],
      },
      GAME: {
        new: ["Filter games by platform."],
      },
      COMIC: {
        new: [
          "Comics whose series matches your search come first.",
          "Graphic novels are labeled in search results.",
        ],
      },
    },
  },
  {
    date: "2026-12-23",
    title: "Comics, IMDb ratings and a page for every title",
    sections: {
      APP: {
        new: [
          "Movies, TV shows, games and books each have their own section, with a count.",
          "Each title has its own page with its plot, ratings, cast or creators, and your copies and notes.",
          "Wide screens show filters, your list and the details side by side.",
          "The list view shows a cover, year and genre for each title.",
        ],
        fixed: ["Titles you renamed show their new name in the list."],
      },
      MOVIE: {
        new: ["Movies show their IMDb rating, main cast and crew. Ratings update every day, and you can sort by them."],
      },
      TV: {
        new: ["TV shows show their IMDb rating, main cast and crew. Ratings update every day, and you can sort by them."],
      },
      COMIC: {
        new: [
          "Single issues and graphic novels have their own section in your vault and wishlist.",
          "Key facts show first appearances, deaths, origins and iconic covers.",
          "Type or paste a comic’s full barcode to find the exact issue.",
          "The list shows each comic’s publisher.",
        ],
      },
    },
  },
  {
    date: "2026-12-22",
    title: "Track every copy you own",
    sections: {
      APP: {
        new: [
          "Record each copy of a title separately, with its own format, edition and seasons.",
          "Adding a title you already own offers to add another copy.",
          "Fix a wrong title or cover yourself in Edit.",
          "Your vault and wishlist open faster.",
        ],
        fixed: [
          "Search finds titles by the name you gave them.",
          "Scanning books no longer uses up the lookups for discs and games.",
        ],
      },
    },
  },
  {
    date: "2026-10-03",
    title: "Smoother adding and a new look",
    sections: {
      APP: {
        new: [
          "New colors in the light and dark themes, and buttons that show when something has saved.",
          "If you leave before saving, “Finish adding” brings your pick back.",
          "When a search finds nothing, it tells you if another section has a match.",
        ],
      },
      TV: {
        new: ["Pick the seasons you own when you add a TV show."],
      },
      GAME: {
        new: ["Game results show their platforms, so you can tell releases with the same name apart."],
      },
    },
  },
  {
    date: "2026-10-02",
    title: "List view",
    sections: {
      APP: {
        new: [
          "Switch between thumbnails and a list. Your choice is remembered.",
          "One title can have several formats or platforms.",
        ],
      },
    },
  },
  {
    date: "2026-09-30",
    title: "Your catalog is now your vault",
    sections: {
      APP: {
        new: ["The page for things you own is now called Vault. Old links still work."],
        fixed: ["Screen readers announce ratings, errors and the selected section."],
      },
      BOOK: {
        fixed: ["Book covers load properly."],
      },
    },
  },
  {
    date: "2026-08-25",
    title: "Wishlist, books and barcode scanning",
    sections: {
      APP: {
        new: [
          "Keep a wishlist of things you want, separate from what you own.",
          "Scan or type a barcode or ISBN to add something without searching for it.",
        ],
      },
      BOOK: {
        new: ["Add books to your collection."],
      },
    },
  },
];
