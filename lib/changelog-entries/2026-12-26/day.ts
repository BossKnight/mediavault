import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Real game boxes, more ways to filter, and richer details",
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
        "See the full release date, publisher and developer, wherever they’re known. Games you already have get their publisher in the daily check.",
        "Editing a game opens a wide window with Main, Personal, Cover and Description tabs. On a phone it fills the screen.",
        "Move through your games with Previous and Next without closing Edit.",
        "Choose a copy’s platform from one menu that lists them all.",
        "Record whether each copy is loose, complete in box (CIB) or new, whether it has its box and manual, its region and its barcode.",
        "Correct a game’s release date, developer, publisher, genres or description, and set its age rating. Automatic updates won’t change what you type.",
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
};
