import { FormField } from "@/components/ui/form-field";
import { FormatSelect } from "@/features/catalog/format-select";
import type { ComicCover } from "@/features/catalog/use-comic-covers";
import { VariantCovers } from "@/features/catalog/variant-picker";
import { VolumePicker } from "@/features/catalog/volume-picker";
import type { CopyFields } from "@/lib/copies";
import { COMIC_FORMATS, MANGA_FORMATS, MAX_VARIANT_LETTER_LENGTH, MAX_VARIANT_NAME_LENGTH } from "@/types/media";

interface CopyFieldsProps {
  copy: CopyFields;
  onChange: (copy: CopyFields) => void;
}

/** The format, barcode and cover of one copy of a comic. */
export function ComicCopyFields({ copy, covers, onChange }: CopyFieldsProps & { covers: ComicCover[] }) {
  const change = (fields: Partial<CopyFields>) => onChange({ ...copy, ...fields });

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormatSelect label="Format" value={copy.format} formats={COMIC_FORMATS} onChange={(format) => change({ format })} />
      <FormField
        label="Barcode"
        inputMode="numeric"
        value={copy.barcode ?? ""}
        maxLength={24}
        autoComplete="off"
        onChange={(event) => change({ barcode: event.target.value || null })}
      />
      <FormField
        label="Variant"
        value={copy.variantLetter ?? ""}
        maxLength={MAX_VARIANT_LETTER_LENGTH}
        placeholder="e.g. B"
        onChange={(event) => change({ variantLetter: event.target.value || null })}
      />
      <FormField
        label="Variant description"
        value={copy.variantName ?? ""}
        maxLength={MAX_VARIANT_NAME_LENGTH}
        placeholder="e.g. Foil cover"
        // A picture belongs to the name it was chosen with.
        onChange={(event) => change({ variantName: event.target.value || null, variantCoverUrl: null })}
      />
      {covers.length > 0 && (
        <div className="text-sm sm:col-span-2">
          <VariantCovers
            covers={covers}
            value={copy.variantName ?? null}
            onChange={(variant) => change({ variantName: variant?.name ?? null, variantCoverUrl: variant?.coverUrl ?? null })}
          />
        </div>
      )}
    </div>
  );
}

/** The format of one copy of a manga, and the volumes in it. */
export function MangaCopyFields({
  copy,
  releasedVolumes,
  onChange,
}: CopyFieldsProps & { releasedVolumes: number[] | null | undefined }) {
  return (
    <>
      <FormatSelect
        label="Format"
        value={copy.format}
        formats={MANGA_FORMATS}
        onChange={(format) => onChange({ ...copy, format })}
      />
      <VolumePicker
        released={releasedVolumes}
        volumes={copy.volumes ?? []}
        onChange={(volumes) => onChange({ ...copy, volumes })}
      />
    </>
  );
}
