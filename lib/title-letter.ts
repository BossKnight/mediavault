import { titleSortKey } from "@/lib/title-order";

/** What titles that don't begin with a letter from A to Z go under. */
export const OTHER_TITLES = "#";

/** The letter a title is filed under: "The Matrix" goes under M, "Éclair" under E and "300" under "#". */
export function titleLetter(title: string): string {
  const first = titleSortKey(title).normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : OTHER_TITLES;
}
