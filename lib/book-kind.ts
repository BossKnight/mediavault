import type { BookKind } from "@/types/media";

const MAX_SUBJECTS = 6;

// Many exam guides have no subjects at all, so only the title tells.
const EXAM_PREP_TITLE =
  /\bcomptia\b|\b(?:study|exam|certification) guide\b|\bpractice (?:tests?|exams?|questions)\b|\b(?:exam|test) prep\b/i;
const NONFICTION = /\bnon[- ]?fiction\b/i;
const FICTION = /\bfiction\b|\bfictitious character/i;
// Books about novels and how to write them, such as "Horror fiction--Technique".
const ABOUT_FICTION = /\b(?:criticism|authorship|technique|fiction writing)\b/i;
// Also put on novelists' memoirs, for what they write, unlike "Fiction, horror" or "Biographical fiction".
const GENRE_NAME = /^(?:[\w-]+ )?(?:science|horror|fantasy|crime|detective|mystery) fiction$/i;
// "Juvenile literature" isn't here because Open Library puts it on novels too.
const FACTUAL_SUBJECTS = [
  /\b(?:auto)?biograph(?:y|ies)\b|\bmemoirs?\b/i,
  /\bauthorship\b/i,
  /\b(?:examinations|study guides|certification)\b/i,
  /^computer (?:networks|security|software|programming)\b/i,
  /^(?:computers|business & economics|technology & engineering|self-help|study aids|health & fitness)(?: \/|$)/i,
];

/** Whether a book is fiction, going by its title and subjects, or null when they don't say. */
export function readBookKind({ title, genres }: { title: string; genres: string[] }): BookKind | null {
  if (EXAM_PREP_TITLE.test(title) || genres.some((genre) => NONFICTION.test(genre))) return "NONFICTION";

  const fiction = genres.filter((genre) => FICTION.test(genre) && !ABOUT_FICTION.test(genre));
  if (fiction.some((genre) => !GENRE_NAME.test(genre))) return "FICTION";
  if (genres.some((genre) => FACTUAL_SUBJECTS.some((subject) => subject.test(genre)))) return "NONFICTION";
  return fiction.length > 0 ? "FICTION" : null;
}

/**
 * The first few of a book's subjects, which can run to a hundred. When only a
 * later one says whether it's fiction, the last place goes to that answer.
 */
export function pickSubjects(title: string, subjects: string[]): string[] {
  const picked = subjects.slice(0, MAX_SUBJECTS);
  const kind = readBookKind({ title, genres: subjects });
  if (kind === null || kind === readBookKind({ title, genres: picked })) return picked;
  return [...picked.slice(0, MAX_SUBJECTS - 1), kind === "FICTION" ? "Fiction" : "Nonfiction"];
}
