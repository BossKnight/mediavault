import type { Copy, Prisma } from "@prisma/client";
import { isSamePrinting, printingOf } from "@/lib/copies";
import { copyIsbns } from "@/lib/copy-isbns";
import { lookupPrinting } from "@/lib/external-apis/book-printing";
import { isDueToday } from "@/lib/missing-details";
import { prisma } from "@/lib/prisma";
import type { BookPrinting } from "@/types/media";

// Leaves the rest of a scheduled run to the other details.
const TIME_LIMIT_MS = 45 * 1000;
const LOOKUP_INTERVAL_MS = 1000;

type PrintingCopy = Pick<Copy, "id" | "barcode" | "createdAt" | keyof BookPrinting>;

interface EntryWithCopies<CopyRow extends PrintingCopy> {
  ownership: string;
  mediaItem: { mediaType: string; source: string; isbn: string | null };
  copies: CopyRow[];
}

/** Copies saved before these were kept, and new ones, don't wait for their day. */
const lacksOrigin = ({ country, language }: BookPrinting) => !country && !language;
// Few books are translations, so having no translator doesn't count.
const isIncomplete = ({ publisher, pageCount, publicationDate, country, language }: BookPrinting) =>
  !publisher || !pageCount || !publicationDate || !country || !language;

/** Each copy that has an ISBN but lacks something its printing could fill in. */
function findIncomplete<CopyRow extends PrintingCopy>({ mediaItem, ownership, copies }: EntryWithCopies<CopyRow>) {
  // An item added by hand has only what its owner typed.
  if (mediaItem.mediaType !== "BOOK" || mediaItem.source === "MANUAL" || ownership !== "OWNED") return [];
  const isbns = copyIsbns(mediaItem.isbn, copies);
  return copies.flatMap((copy, index) => {
    const isbn = isbns[index];
    return isbn && isIncomplete(copy) ? [{ copy, isbn }] : [];
  });
}

/** Fills a copy's blanks and returns them, or null when there was nothing to add. */
async function fillCopy(copy: PrintingCopy, isbn: string): Promise<BookPrinting | null> {
  const found = await lookupPrinting(isbn);
  if (!found) return null;
  const known = printingOf(copy);
  const filled: BookPrinting = {
    publisher: known.publisher ?? found.publisher,
    pageCount: known.pageCount ?? found.pageCount,
    publicationDate: known.publicationDate ?? found.publicationDate,
    country: known.country ?? found.country,
    language: known.language ?? found.language,
    translators: known.translators.length > 0 ? known.translators : found.translators,
  };
  if (isSamePrinting(filled, known)) return null;
  // Matching the values read earlier keeps this from replacing something typed in the meantime.
  const { count } = await prisma.copy.updateMany({
    where: { ...known, id: copy.id, translators: { equals: known.translators } },
    data: filled,
  });
  return count > 0 ? filled : null;
}

/** An entry with its books' printing details filled in. Best effort: the entry is already saved without them. */
export async function fillEntryPrintings<CopyRow extends PrintingCopy, Entry extends EntryWithCopies<CopyRow>>(
  entry: Entry & EntryWithCopies<CopyRow>,
): Promise<Entry> {
  const filled = new Map<string, BookPrinting>();
  await Promise.all(
    findIncomplete(entry).map(async ({ copy, isbn }) => {
      try {
        const printing = await fillCopy(copy, isbn);
        if (printing) filled.set(copy.id, printing);
      } catch (error) {
        console.warn(`Couldn't look up the printing of ISBN ${isbn}`, error);
      }
    }),
  );
  if (filled.size === 0) return entry;
  return { ...entry, copies: entry.copies.map((copy) => ({ ...copy, ...filled.get(copy.id) })) };
}

const printingInclude = {
  mediaItem: { select: { mediaType: true, source: true, isbn: true } },
  copies: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
} satisfies Prisma.UserMediaProgressInclude;

export interface PrintingsSummary {
  checked: number;
  updated: number;
}

/**
 * Looks up the printing of every owned book that has an ISBN and blanks. One
 * with no country or language is tried daily, and one with only other blanks on
 * the same days as other missing details.
 */
export async function fillMissingPrintings(now = new Date()): Promise<PrintingsSummary> {
  const entries = await prisma.userMediaProgress.findMany({
    where: { ownership: "OWNED", mediaItem: { mediaType: "BOOK" }, copies: { some: {} } },
    include: printingInclude,
    orderBy: { createdAt: "desc" },
  });
  const due = entries
    .flatMap((entry) => findIncomplete(entry))
    .filter(({ copy }) => lacksOrigin(copy) || isDueToday(copy.createdAt, now));

  const summary: PrintingsSummary = { checked: 0, updated: 0 };
  const stopAt = Date.now() + TIME_LIMIT_MS;
  for (const { copy, isbn } of due) {
    if (Date.now() >= stopAt) break;
    try {
      if (await fillCopy(copy, isbn)) summary.updated += 1;
    } catch (error) {
      console.warn(`Couldn't look up the printing of ISBN ${isbn}`, error);
    }
    summary.checked += 1;
    await new Promise((resolve) => setTimeout(resolve, LOOKUP_INTERVAL_MS));
  }
  return summary;
}
