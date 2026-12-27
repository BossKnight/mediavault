import { automaticGoosebumpsSeries, goosebumpsOwnTitle } from "@/lib/goosebumps-series";
import type { TitleSeries } from "@/lib/movie-series";
import { readSeriesNote } from "@/lib/series-note";

const MIDDLE_EARTH = "Middle-earth";
// Open Library doesn't link The Hobbit to its sequel, and a book is saved with
// its edition's date, so story order has to come from here. The later volumes
// go first because their titles can start with "The Lord of the Rings".
const TOLKIEN_VOLUMES: { title: RegExp; order: number }[] = [
  { title: /\breturn of the king\b/i, order: 4 },
  { title: /\btwo towers\b/i, order: 3 },
  { title: /\bfellowship of the ring\b|\blord of the rings\b/i, order: 2 },
  { title: /\bhobbit\b/i, order: 1 },
];

interface Book {
  title: string;
  creator?: string | null;
}

const isByStine = ({ creator }: Book) => /\bstine\b/i.test(creator ?? "");

function tolkienSeries({ title, creator }: Book): TitleSeries | null {
  if (!/\btolkien\b/i.test(creator ?? "")) return null;
  const volume = TOLKIEN_VOLUMES.find((candidate) => candidate.title.test(title));
  return volume ? { name: MIDDLE_EARTH, followsMainFilms: false, order: volume.order } : null;
}

/** The series and number written in the title itself, for any other book. */
function writtenSeries({ title }: Book): TitleSeries | null {
  const note = readSeriesNote(title);
  if (!note) return null;
  const { seriesName, number } = note;
  return {
    name: seriesName,
    filedUnder: seriesName,
    followsMainFilms: false,
    order: number,
    numberLabel: `${seriesName} #${number}`,
  };
}

/** The series a book belongs to by itself, or null when it isn't known and its title doesn't say. */
export function automaticBookSeries(book: Book): TitleSeries | null {
  const builtIn = isByStine(book) ? automaticGoosebumpsSeries(book.title) : tolkienSeries(book);
  return builtIn ?? writtenSeries(book);
}

/** A book's own name, without the series and number that are shown apart: "The Barking Ghost". */
export function bookOwnTitle(book: Book): string {
  const title = isByStine(book) ? goosebumpsOwnTitle(book.title) : book.title;
  return title === book.title ? (readSeriesNote(title)?.ownTitle ?? title) : title;
}
