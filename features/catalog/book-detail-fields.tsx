import { ListInput } from "@/components/ui/list-input";
import { automaticBookFields } from "@/features/catalog/book-fields";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { CorrectedList } from "@/features/catalog/corrected-list";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { BOOK_GENRES } from "@/lib/book-genres";
import {
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_NAMES,
  MAX_NAME_LENGTH,
  MAX_SUBJECTS,
  MAX_SUBJECT_LENGTH,
  MAX_TITLE_LENGTH,
  type CatalogEntry,
} from "@/types/media";

interface BookDetailFieldsProps extends Pick<EntryForm, "fields" | "setField"> {
  entry: CatalogEntry;
}

/** A book's subtitle, people, genres and subjects, filled in with what's known. */
export function BookDetailFields({ entry, fields, setField }: BookDetailFieldsProps) {
  const automatic = automaticBookFields(entry);

  return (
    <>
      <CorrectedField
        label="Subtitle"
        value={fields.subtitle}
        automatic={automatic.subtitle}
        maxLength={MAX_TITLE_LENGTH}
        onChange={(subtitle) => setField("subtitle", subtitle)}
      />
      <CorrectedList
        label="Authors"
        placeholder="Add an author"
        hint={fields.authors.length > 1 ? "The book is filed under the first author." : undefined}
        values={fields.authors}
        automatic={automatic.authors}
        maxItems={MAX_NAMES}
        maxLength={MAX_NAME_LENGTH}
        onChange={(authors) => setField("authors", authors)}
      />
      <ListInput
        label="Illustrators"
        placeholder="Add an illustrator"
        values={fields.illustrators}
        maxItems={MAX_NAMES}
        maxLength={MAX_NAME_LENGTH}
        onChange={(illustrators) => setField("illustrators", illustrators)}
      />
      <CorrectedList
        label="Genres"
        placeholder="Add a genre"
        values={fields.shortGenres}
        automatic={automatic.shortGenres}
        suggestions={BOOK_GENRES}
        maxItems={MAX_GENRES}
        maxLength={MAX_GENRE_LENGTH}
        onChange={(genres) => setField("shortGenres", genres)}
      />
      <CorrectedList
        label="Subjects"
        placeholder="Add a subject"
        values={fields.subjects}
        automatic={automatic.subjects}
        maxItems={MAX_SUBJECTS}
        maxLength={MAX_SUBJECT_LENGTH}
        onChange={(subjects) => setField("subjects", subjects)}
      />
    </>
  );
}
