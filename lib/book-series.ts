import { automaticGoosebumpsSeries } from "@/lib/goosebumps-series";
import type { TitleSeries } from "@/lib/movie-series";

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

/** The series a book belongs to by itself, or null when it isn't a known one. */
export function automaticBookSeries({ title, creator }: { title: string; creator?: string | null }): TitleSeries | null {
  if (/\bstine\b/i.test(creator ?? "")) return automaticGoosebumpsSeries(title);
  if (!/\btolkien\b/i.test(creator ?? "")) return null;
  const volume = TOLKIEN_VOLUMES.find((candidate) => candidate.title.test(title));
  return volume ? { name: MIDDLE_EARTH, followsMainFilms: false, order: volume.order } : null;
}
