import { OwnedCopies } from "@/features/catalog/owned-copies";
import type { EntryForm } from "@/features/catalog/use-entry-form";
import { WantedFormatField } from "@/features/catalog/wanted-format-field";
import type { CatalogEntry } from "@/types/media";

interface EditEditionTabProps {
  entry: CatalogEntry;
  form: EntryForm;
}

/** The copies of a movie or TV show owned, or the format wanted. */
export function EditEditionTab({ entry, form: { fields, setField, copies, setCopies } }: EditEditionTabProps) {
  if (fields.ownership === "WISHLIST") {
    return (
      <WantedFormatField
        mediaType={entry.mediaItem.mediaType}
        value={fields.wantedFormat}
        onChange={(format) => setField("wantedFormat", format)}
      />
    );
  }
  return (
    <OwnedCopies
      mediaItem={entry.mediaItem}
      copies={copies}
      seasonsNeedReview={entry.seasonsNeedReview}
      onChange={setCopies}
      hasBarcode
    />
  );
}
