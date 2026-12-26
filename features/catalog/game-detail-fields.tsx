import { ChoiceSelect } from "@/features/catalog/choice-select";
import { CorrectedField } from "@/features/catalog/corrected-field";
import { automaticFields } from "@/features/catalog/detail-fields";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { ESRB_RATINGS } from "@/lib/esrb-ratings";
import { formatReleaseDate } from "@/lib/publication-facts";
import { MAX_PUBLISHER_LENGTH, type CatalogEntry } from "@/types/media";

interface GameDetailFieldsProps extends Pick<EntryForm, "fields" | "setField"> {
  entry: CatalogEntry;
}

const MAX_GENRES_TEXT = 400;

/** A game's release, makers and genres, filled in with what's known. */
export function GameDetailFields({ entry, fields, setField }: GameDetailFieldsProps) {
  const automatic = automaticFields(entry);

  return (
    <>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">
        <CorrectedField
          label="Release date"
          type="date"
          value={fields.releaseDate}
          automatic={automatic.releaseDate}
          automaticLabel={automatic.releaseDate && formatReleaseDate(automatic.releaseDate)}
          onChange={(date) => setField("releaseDate", date)}
        />
        <ChoiceSelect
          label="ESRB rating"
          value={fields.esrbRating || null}
          choices={ESRB_RATINGS}
          // Choosing the automatic rating follows it again, so there is nothing to clear.
          canClear={!automatic.esrbRating}
          onChange={(rating) => setField("esrbRating", rating ?? "")}
        />
      </div>
      <CorrectedField
        label="Developer"
        value={fields.developer}
        automatic={automatic.developer}
        maxLength={MAX_PUBLISHER_LENGTH}
        onChange={(developer) => setField("developer", developer)}
      />
      <CorrectedField
        label="Publisher"
        value={fields.publisher}
        automatic={automatic.publisher}
        maxLength={MAX_PUBLISHER_LENGTH}
        onChange={(publisher) => setField("publisher", publisher)}
      />
      <CorrectedField
        label="Genres"
        value={fields.genres}
        automatic={automatic.genres}
        maxLength={MAX_GENRES_TEXT}
        placeholder="e.g. Action, Role-playing"
        onChange={(genres) => setField("genres", genres)}
      />
    </>
  );
}
