import { readAuthor } from "@/lib/book-author";
import { MAX_NAMES, MAX_NAME_LENGTH } from "@/types/media";
import type { OpenLibraryEditionRecord } from "./types";

// "Albert Camus ; translated from the French by Matthew Ward." Each part of a statement ends at a semicolon.
const TRANSLATED_BY = /\btranslat(?:ed|ion)\b[^;]*?\bby\s+([^;]+)/i;
// What can follow the names: "with an introduction by" and "; edited by".
const AFTER_NAMES = /[,.]?\s+(?:with|edited|illustrated|introduc\w*)\b.*$/i;
const BETWEEN_NAMES = /\s*(?:,|&|\band\b)\s*/i;

/** Who translated a printing, from its list of contributors or else from the title page's wording. */
export function readTranslators({ contributors = [], by_statement = "" }: OpenLibraryEditionRecord): string[] {
  const listed = contributors.filter(({ role }) => /translat/i.test(role ?? "")).map(({ name }) => name ?? "");
  const credited = by_statement.match(TRANSLATED_BY)?.[1]?.replace(AFTER_NAMES, "").replace(/[\s.\]]+$/, "") ?? "";
  const names = listed.length > 0 ? listed : credited.split(BETWEEN_NAMES);
  const tidied = names.flatMap((name) => readAuthor(name)?.name ?? []);
  return [...new Set(tidied)].filter((name) => name.length <= MAX_NAME_LENGTH).slice(0, MAX_NAMES);
}
