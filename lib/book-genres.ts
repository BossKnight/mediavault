import { readBookKind } from "@/lib/book-kind";
import { hasPublisher, type BookKind, type MediaType } from "@/types/media";

export interface GenreSource {
  title: string;
  creator: string | null;
  genres: string[];
}

type GenreRule = [genre: string, subjects: RegExp];

const STORY_GENRES: GenreRule[] = [
  ["Horror", /\bhorror\b|\bghost stor|\b(?:monsters|vampires?|werewolves|zombies)\b|\bhaunted houses?\b/i],
  ["Science fiction", /\bscience[- ]fiction\b|\bsci-?fi\b|\bspace (?:warfare|opera)\b|\bdystopia/i],
  // "Fantasy games" is a subject of novels about playing them.
  ["Fantasy", /\bfantasy\b(?! games?\b)|\bwizards?\b|\bhobbits?\b/i],
  ["Mystery & thriller", /\bmyster(?:y|ies)\b|\bthrillers?\b|\bsuspense\b|\bdetective\b|\bcrime\b/i],
  ["Action & adventure", /\baction\b|\badventures?\b|\badventure stories\b/i],
  ["Superheroes", /\bsuperhero(?:es)?\b/i],
  ["Romance", /\bromance\b|\blove stories\b/i],
  ["Drama", /\bdrama\b/i],
  ["Historical fiction", /\bhistorical fiction\b|\bfiction, historical\b/i],
];

const FACTUAL_GENRES: GenreRule[] = [
  ["Biography & memoir", /\b(?:auto)?biograph(?:y|ies)\b|\bmemoirs?\b/i],
  ["Business & careers", /^business\b|\bcareers\b|\bemployment\b|\bjob hunting\b/i],
  ["Computers & technology", /^computers?\b|\bcomptia\b|^technology\b|\binformation technology\b/i],
  ["History", /^history\b|--history\b/i],
  ["Science", /^science(?!\w)(?![- ]fiction)|\b(?:physics|astronomy|biology)\b/i],
  ["Health & self-help", /^(?:health|self-help)\b/i],
];

const SHARED_GENRES: GenreRule[] = [
  ["Humor", /\bhumou?r(?:ous)?\b|\bcomedy\b|^wit and humor\b/i],
  ["Classics", /\bclassics?\b/i],
];

// Open Library rarely calls a book a classic, and gives some books no genre at
// all, so these authors' stories get what they're known for as well.
const AUTHOR_GENRES: [creator: RegExp, genres: string[]][] = [
  [/\bstine\b/i, ["Horror"]],
  [/\bstephen king\b/i, ["Horror"]],
  [/\b(?:bram stoker|mary (?:wollstonecraft )?shelley|edgar allan poe)\b/i, ["Horror", "Classics"]],
  [/\b(?:h\. ?g\. wells|jules verne)\b/i, ["Science fiction", "Classics"]],
  [/\b(?:isaac asimov|robert a\. heinlein)\b/i, ["Science fiction"]],
  [/\btolkien\b/i, ["Fantasy"]],
  [/\bmatt dinniman\b/i, ["Fantasy", "Science fiction"]],
  [
    /\b(?:albert camus|franz kafka|jane austen|charles dickens|mark twain|herman melville|leo tolstoy|fyodor dostoe?vsky|(?:charlotte|emily) bront[eë]|oscar wilde|george orwell|ernest hemingway|f\. scott fitzgerald|john steinbeck|william shakespeare)\b|^homer$/i,
    ["Classics"],
  ],
];

/**
 * A book, comic or manga's genres from a short fixed list. Its saved subjects
 * run from "Horror tales" to "Ventriloquism", too many to choose from.
 */
export function readShortGenres({ title, creator, genres }: GenreSource, kind: BookKind | null = null): string[] {
  const rules = [
    ...(kind === "NONFICTION" ? [] : STORY_GENRES),
    ...(kind === "FICTION" ? [] : FACTUAL_GENRES),
    ...SHARED_GENRES,
  ];
  const named = rules.filter(([, subjects]) => genres.some((genre) => subjects.test(genre))).map(([genre]) => genre);
  const byAuthor =
    kind === "NONFICTION" || !creator
      ? []
      : AUTHOR_GENRES.flatMap(([author, known]) => (author.test(creator) ? known : []));
  // Many exam guides have no subjects at all, so only the title tells.
  const byTitle = /\bcomptia\b/i.test(title) ? ["Computers & technology"] : [];
  return [...new Set([...named, ...byAuthor, ...byTitle])];
}

/** Every short genre a book can have. */
export const BOOK_GENRES: readonly string[] = [...STORY_GENRES, ...FACTUAL_GENRES, ...SHARED_GENRES].map(([genre]) => genre);

interface GenreEntry {
  bookKindOverride: BookKind | null;
  mediaItem: GenreSource & { mediaType: MediaType };
}

/** The short genres of a book, comic or manga. Other titles already have short ones of their own. */
export function readEntryGenres({ bookKindOverride, mediaItem }: GenreEntry): string[] | undefined {
  if (mediaItem.mediaType === "BOOK") return readShortGenres(mediaItem, bookKindOverride ?? readBookKind(mediaItem));
  return hasPublisher(mediaItem.mediaType) ? readShortGenres(mediaItem) : undefined;
}
