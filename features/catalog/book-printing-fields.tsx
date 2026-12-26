import { useState } from "react";
import { FormField } from "@/components/ui/form-field";
import type { CopyFields } from "@/lib/copies";
import { formatPublicationDate } from "@/lib/publication-date";
import { MAX_PUBLISHER_LENGTH, type BookPrinting, type CatalogCopy } from "@/types/media";

type BookCopy = CopyFields & Pick<CatalogCopy, "isbn">;

interface BookPrintingFieldsProps {
  copy: BookCopy;
  // Whether saving looks up what's left blank.
  isLookedUp: boolean;
  onChange: (copy: BookCopy) => void;
}

const onlyDigits = (value: string) => value.replace(/\D/g, "").slice(0, 5);

const printingOf = ({ publisher, pageCount, publicationDate }: CopyFields): BookPrinting => ({
  publisher: publisher ?? null,
  pageCount: pageCount ?? null,
  publicationDate: publicationDate ?? null,
});
const isSamePrinting = (a: BookPrinting, b: BookPrinting) =>
  a.publisher === b.publisher && a.pageCount === b.pageCount && a.publicationDate === b.publicationDate;

/** The ISBN, publisher, pages and publication date of one copy of a book. */
export function BookPrintingFields({ copy, isLookedUp, onChange }: BookPrintingFieldsProps) {
  const [saved] = useState(() => ({ isbn: copy.isbn ?? "", barcode: copy.barcode, printing: printingOf(copy) }));
  // Kept as typed, since a half-typed date can't be read back.
  const [dateText, setDateText] = useState(() =>
    copy.publicationDate ? formatPublicationDate(copy.publicationDate) : "",
  );

  function change(printing: Partial<BookPrinting>) {
    onChange({ ...copy, ...printing });
  }

  function showPrinting(printing: BookPrinting) {
    setDateText(printing.publicationDate ? formatPublicationDate(printing.publicationDate) : "");
    return printing;
  }

  function changeIsbn(isbn: string) {
    if (isbn.trim() === saved.isbn) {
      const isCleared = isSamePrinting(printingOf(copy), { publisher: null, pageCount: null, publicationDate: null });
      onChange({ ...copy, isbn, barcode: saved.barcode, ...(isCleared && showPrinting(saved.printing)) });
      return;
    }
    // The saved details describe the saved ISBN's printing, so another ISBN starts without them.
    const isOutdated = saved.isbn !== "" && isSamePrinting(printingOf(copy), saved.printing);
    const cleared = isOutdated && showPrinting({ publisher: null, pageCount: null, publicationDate: null });
    onChange({ ...copy, isbn, barcode: isbn.trim() || null, ...cleared });
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField
        label="ISBN"
        value={copy.isbn ?? ""}
        maxLength={20}
        autoComplete="off"
        hint={isLookedUp ? "Saving looks up the details you leave blank." : undefined}
        onChange={(event) => changeIsbn(event.target.value)}
      />
      <FormField
        label="Publisher"
        value={copy.publisher ?? ""}
        maxLength={MAX_PUBLISHER_LENGTH}
        onChange={(event) => change({ publisher: event.target.value || null })}
      />
      <FormField
        label="Pages"
        inputMode="numeric"
        value={copy.pageCount?.toString() ?? ""}
        onChange={(event) => change({ pageCount: Number(onlyDigits(event.target.value)) || null })}
      />
      <FormField
        label="Publication date"
        value={dateText}
        maxLength={30}
        placeholder="e.g. Mar 5, 2009 or 2009"
        onChange={(event) => {
          setDateText(event.target.value);
          change({ publicationDate: event.target.value.trim() || null });
        }}
      />
    </div>
  );
}
