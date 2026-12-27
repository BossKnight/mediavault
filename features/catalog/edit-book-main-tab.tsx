import { BookDetailFields } from "@/features/catalog/book-detail-fields";
import { BookPrintingFields } from "@/features/catalog/book-printing-fields";
import { CopyList } from "@/features/catalog/copy-list";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { EditListFooter } from "@/features/catalog/edit-list-footer";
import { FormatSelect } from "@/features/catalog/format-select";
import { SortTitleField } from "@/features/catalog/sort-title-field";
import type { CopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { BOOK_FORMATS, MAX_TITLE_LENGTH, type CatalogEntry } from "@/types/media";

interface EditBookTabProps {
  entry: CatalogEntry;
  form: EntryForm;
  copyRows: CopyRows;
}

/** What the book is, and the copies owned or the format wanted. */
export function EditBookMainTab({ entry, form, copyRows }: EditBookTabProps) {
  const { fields, setField } = form;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <CorrectedField
            label="Title"
            value={fields.titleOverride}
            automatic={entry.mediaItem.title}
            maxLength={MAX_TITLE_LENGTH}
            onChange={(title) => setField("titleOverride", title)}
          />
          <SortTitleField
            entryId={entry.id}
            value={fields.sortTitle}
            onChange={(sortTitle) => setField("sortTitle", sortTitle)}
          />
          <BookDetailFields entry={entry} fields={fields} setField={setField} />
        </div>
        <div className="min-w-0">
          {fields.ownership === "OWNED" ? (
            <CopyList {...copyRows}>
              {(copy, change) => (
                <BookPrintingFields
                  entryId={entry.id}
                  copy={copy}
                  isLookedUp={entry.mediaItem.source !== "MANUAL"}
                  onChange={change}
                />
              )}
            </CopyList>
          ) : (
            <FormatSelect
              label="Format you want"
              formats={BOOK_FORMATS}
              value={fields.wantedFormat}
              onChange={(format) => setField("wantedFormat", format)}
            />
          )}
        </div>
      </div>
      <EditListFooter entry={entry} form={form} />
    </div>
  );
}
