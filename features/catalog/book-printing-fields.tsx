import { useState } from "react";
import { FormField } from "@/components/ui/form-field";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import { FormatSelect } from "@/features/catalog/format-select";
import { IsbnMatchWarning } from "@/features/catalog/isbn-match-warning";
import { BOOK_COUNTRIES, BOOK_LANGUAGES } from "@/lib/book-origin";
import { type CopyFields, isSamePrinting, printingOf } from "@/lib/copies";
import { formatPublicationDate } from "@/lib/publication-date";
import { languageName } from "@/lib/publication-facts";
import { BOOK_FORMATS, MAX_PUBLISHER_LENGTH, type BookPrinting, type CatalogCopy } from "@/types/media";

type BookCopy = CopyFields & Pick<CatalogCopy, "isbn">;

interface BookPrintingFieldsProps {
  entryId: string;
  copy: BookCopy;
  // Whether saving looks up what's left blank.
  isLookedUp: boolean;
  onChange: (copy: BookCopy) => void;
}

const onlyDigits = (value: string) => value.replace(/\D/g, "").slice(0, 5);

const BLANK_PRINTING = printingOf({});
const nameOfLanguage = (code: string) => languageName(code) ?? code;

/** The ISBN, format and printing details of one copy of a book. */
export function BookPrintingFields({ entryId, copy, isLookedUp, onChange }: BookPrintingFieldsProps) {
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
      const isCleared = isSamePrinting(printingOf(copy), BLANK_PRINTING);
      onChange({ ...copy, isbn, barcode: saved.barcode, ...(isCleared && showPrinting(saved.printing)) });
      return;
    }
    // The saved details describe the saved ISBN's printing, so another ISBN starts without them.
    const isOutdated = saved.isbn !== "" && isSamePrinting(printingOf(copy), saved.printing);
    const cleared = isOutdated && showPrinting(BLANK_PRINTING);
    onChange({ ...copy, isbn, barcode: isbn.trim() || null, ...cleared });
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-1.5">
        <FormField
          label="ISBN"
          value={copy.isbn ?? ""}
          maxLength={20}
          autoComplete="off"
          hint={isLookedUp ? "Saving looks up the details you leave blank." : undefined}
          onChange={(event) => changeIsbn(event.target.value)}
        />
        <IsbnMatchWarning entryId={entryId} isbn={copy.isbn ?? ""} />
      </div>
      <FormField
        label="Pages"
        inputMode="numeric"
        value={copy.pageCount?.toString() ?? ""}
        onChange={(event) => change({ pageCount: Number(onlyDigits(event.target.value)) || null })}
      />
      <div className="sm:col-span-2">
        <FormatSelect
          label="Format"
          value={copy.format}
          formats={BOOK_FORMATS}
          onChange={(format) => onChange({ ...copy, format })}
        />
      </div>
      <FormField
        label="Publisher"
        value={copy.publisher ?? ""}
        maxLength={MAX_PUBLISHER_LENGTH}
        onChange={(event) => change({ publisher: event.target.value || null })}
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
      <ChoiceSelect
        label="Country"
        value={copy.country ?? null}
        choices={BOOK_COUNTRIES}
        onChange={(country) => change({ country })}
      />
      <ChoiceSelect
        label="Language"
        value={copy.language ?? null}
        choices={BOOK_LANGUAGES}
        nameOf={nameOfLanguage}
        onChange={(language) => change({ language })}
      />
    </div>
  );
}
