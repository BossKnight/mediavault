import { FormField } from "@/components/ui/form-field";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { CorrectedList } from "@/features/catalog/corrected-list";
import { automaticFields } from "@/features/catalog/detail-fields";
import { automaticScreenFields } from "@/features/catalog/screen-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { BOOK_LANGUAGES } from "@/lib/book-origin";
import { formatReleaseDate, languageName } from "@/lib/publication-facts";
import {
  MAX_CERTIFICATION_LENGTH,
  MAX_GENRES,
  MAX_GENRE_LENGTH,
  MAX_NAMES,
  MAX_NAME_LENGTH,
  MAX_RUNTIME_MINUTES,
  MAX_TAGLINE_LENGTH,
  MAX_TITLE_LENGTH,
  SHOW_STATUSES,
  type CatalogEntry,
} from "@/types/media";

interface ScreenFieldsProps extends Pick<EntryForm, "fields" | "setField"> {
  entry: CatalogEntry;
}

const RUNTIME_DIGITS = String(MAX_RUNTIME_MINUTES).length;
const onlyMinutes = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "").slice(0, RUNTIME_DIGITS);
const nameOfLanguage = (code: string) => languageName(code) ?? code;

/** The other names of a movie or TV show, and its tagline. */
export function ScreenTitleFields({ entry, fields, setField }: ScreenFieldsProps) {
  const automatic = automaticScreenFields(entry);

  return (
    <>
      <CorrectedField
        label="Original title"
        value={fields.originalTitle}
        automatic={automatic.originalTitle}
        maxLength={MAX_TITLE_LENGTH}
        placeholder="If it differs from the title"
        onChange={(title) => setField("originalTitle", title)}
      />
      <FormField
        label="English title"
        value={fields.englishTitle}
        maxLength={MAX_TITLE_LENGTH}
        hint="Search finds it by this name too."
        onChange={(event) => setField("englishTitle", event.target.value)}
      />
      <CorrectedField
        label="Tagline"
        value={fields.tagline}
        automatic={automatic.tagline}
        maxLength={MAX_TAGLINE_LENGTH}
        onChange={(tagline) => setField("tagline", tagline)}
      />
    </>
  );
}

/** When it came out, how long it is, who it's for and its language. */
export function ScreenFactFields({ entry, fields, setField }: ScreenFieldsProps) {
  const automatic = automaticScreenFields(entry);
  const { releaseDate } = automaticFields(entry);
  const isShow = entry.mediaItem.mediaType === "TV";
  const isListed = !automatic.language || BOOK_LANGUAGES.includes(automatic.language);

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-5">
      <CorrectedField
        label={isShow ? "Premiered" : "Release date"}
        type="date"
        value={fields.releaseDate}
        automatic={releaseDate}
        automaticLabel={releaseDate && formatReleaseDate(releaseDate)}
        onChange={(date) => setField("releaseDate", date)}
      />
      <CorrectedField
        label={isShow ? "Episode length (min)" : "Duration (min)"}
        inputMode="numeric"
        value={fields.runtime}
        automatic={automatic.runtime}
        onChange={(runtime) => setField("runtime", onlyMinutes(runtime))}
      />
      <CorrectedField
        label="Audience rating"
        value={fields.certification}
        automatic={automatic.certification}
        maxLength={MAX_CERTIFICATION_LENGTH}
        placeholder={isShow ? "e.g. TV-14" : "e.g. PG-13"}
        onChange={(certification) => setField("certification", certification)}
      />
      <ChoiceSelect
        label="Language"
        value={fields.language || null}
        choices={isListed ? BOOK_LANGUAGES : [automatic.language, ...BOOK_LANGUAGES]}
        nameOf={nameOfLanguage}
        // Choosing the automatic one follows it again, so there is nothing to clear.
        canClear={!automatic.language}
        onChange={(language) => setField("language", language ?? "")}
      />
      {isShow && (
        <ChoiceSelect
          label="Series status"
          value={fields.showStatus || null}
          choices={SHOW_STATUSES}
          canClear={!automatic.showStatus}
          onChange={(status) => setField("showStatus", status ?? "")}
        />
      )}
    </div>
  );
}

/** Its countries, studios and genres. */
export function ScreenListFields({ entry, fields, setField }: ScreenFieldsProps) {
  const automatic = automaticScreenFields(entry);

  return (
    <>
      <CorrectedList
        label="Countries"
        placeholder="Add a country"
        values={fields.countries}
        automatic={automatic.countries}
        maxItems={MAX_NAMES}
        maxLength={MAX_NAME_LENGTH}
        onChange={(countries) => setField("countries", countries)}
      />
      <CorrectedList
        label="Studios"
        placeholder="Add a studio"
        values={fields.studios}
        automatic={automatic.studios}
        maxItems={MAX_NAMES}
        maxLength={MAX_NAME_LENGTH}
        onChange={(studios) => setField("studios", studios)}
      />
      <CorrectedList
        label="Genres"
        placeholder="Add a genre"
        values={fields.screenGenres}
        automatic={automatic.screenGenres}
        maxItems={MAX_GENRES}
        maxLength={MAX_GENRE_LENGTH}
        onChange={(genres) => setField("screenGenres", genres)}
      />
    </>
  );
}
