import { FormField } from "@/components/ui/form-field";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import { automaticComicFields } from "@/features/catalog/comic-fields";
import { CopyListDetails } from "@/features/catalog/copy-list";
import { CorrectedList } from "@/features/catalog/corrected-list";
import { CreatorFields } from "@/features/catalog/creator-fields";
import type { CopyRows } from "@/features/catalog/use-copy-rows";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { BOOK_GENRES } from "@/lib/book-genres";
import { BOOK_LANGUAGES } from "@/lib/book-origin";
import type { CopyFields } from "@/lib/copies";
import { languageName } from "@/lib/publication-facts";
import {
  MAX_CHARACTERS,
  MAX_EDITION_LENGTH,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_NAME_LENGTH,
  type CatalogEntry,
} from "@/types/media";

interface EditComicDetailsTabProps {
  entry: CatalogEntry;
  form: EntryForm;
  copyRows: CopyRows;
}

/** Who made the comic or manga and who's in it, its genres, and each copy's edition, pages and language. */
export function EditComicDetailsTab({ entry, form, copyRows }: EditComicDetailsTabProps) {
  const { fields, setField } = form;

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        <CreatorFields
          entryId={entry.id}
          corrections={fields.creators}
          onChange={(creators) => setField("creators", creators)}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        <CorrectedList
          label="Characters"
          placeholder="Add a character"
          hint="The first five are shown as the main characters."
          values={fields.characters}
          automatic={automaticComicFields(entry).characters}
          maxItems={MAX_CHARACTERS}
          maxLength={MAX_NAME_LENGTH}
          onChange={(characters) => setField("characters", characters)}
        />
        <CorrectedList
          label="Genres"
          placeholder="Add a genre"
          values={fields.shortGenres}
          automatic={entry.automaticDetails?.shortGenres ?? entry.shortGenres ?? []}
          suggestions={BOOK_GENRES}
          maxItems={MAX_GENRES}
          maxLength={MAX_GENRE_LENGTH}
          onChange={(genres) => setField("shortGenres", genres)}
        />
        {fields.ownership === "OWNED" && (
          <CopyListDetails {...copyRows}>
            {(copy, change) => <PrintingFields entry={entry} copy={copy} onChange={change} />}
          </CopyListDetails>
        )}
      </div>
    </div>
  );
}

interface PrintingFieldsProps {
  entry: CatalogEntry;
  copy: CopyFields;
  onChange: (copy: CopyFields) => void;
}

const onlyDigits = (value: string) => value.replace(/\D/g, "").slice(0, 5);
const nameOfLanguage = (code: string) => languageName(code) ?? code;

function PrintingFields({ entry, copy, onChange }: PrintingFieldsProps) {
  const { mediaItem, automaticDetails } = entry;
  const automatic = automaticDetails?.comic === undefined ? mediaItem.comic : automaticDetails.comic;
  const automaticLanguage = automatic?.language?.split("-")[0]?.toLowerCase() ?? null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* A manga copy holds many volumes, each with its own number of pages. */}
      {mediaItem.mediaType === "COMIC" && (
        <FormField
          label="Pages"
          inputMode="numeric"
          value={copy.pageCount?.toString() ?? ""}
          placeholder={automatic?.pageCount?.toString()}
          onChange={(event) => onChange({ ...copy, pageCount: Number(onlyDigits(event.target.value)) || null })}
        />
      )}
      <ChoiceSelect
        label="Language"
        value={copy.language ?? automaticLanguage}
        choices={BOOK_LANGUAGES}
        nameOf={nameOfLanguage}
        // Choosing the automatic language follows it again, so there is nothing to clear.
        canClear={!automaticLanguage}
        onChange={(language) => onChange({ ...copy, language: language === automaticLanguage ? null : language })}
      />
      <div className="sm:col-span-2">
        <FormField
          label="Edition"
          value={copy.edition ?? ""}
          maxLength={MAX_EDITION_LENGTH}
          placeholder="e.g. Second printing"
          onChange={(event) => onChange({ ...copy, edition: event.target.value || null })}
        />
      </div>
    </div>
  );
}
