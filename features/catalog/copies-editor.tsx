"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { BarcodeField } from "@/features/catalog/barcode-field";
import { CopyList } from "@/features/catalog/copy-list";
import { FormatPicker } from "@/features/catalog/format-picker";
import { GameCopyFields } from "@/features/catalog/game-copy-fields";
import { PlatformSelect } from "@/features/catalog/platform-select";
import { SeasonPicker } from "@/features/catalog/season-picker";
import type { ComicCover } from "@/features/catalog/use-comic-covers";
import { useCopyRows } from "@/features/catalog/use-copy-rows";
import { VariantPicker } from "@/features/catalog/variant-picker";
import { VolumePicker } from "@/features/catalog/volume-picker";
import type { CopyFields } from "@/lib/copies";
import { MAX_EDITION_LENGTH, type MediaType } from "@/types/media";

interface CopiesEditorProps {
  mediaType: MediaType;
  // Read once, when the editor mounts; edits are reported through onChange.
  initialCopies: CopyFields[];
  onChange: (copies: CopyFields[]) => void;
  availablePlatforms?: string[];
  // Games only: picks each copy's platform from a menu instead of buttons, and
  // offers its barcode, region and completeness.
  hasGameDetails?: boolean;
  // Movies and TV only: offers each copy's barcode.
  hasBarcode?: boolean;
  // TV only; see SeasonPicker.
  seasonCount?: number | null;
  // Manga only; see VolumePicker.
  releasedVolumes?: number[] | null;
  // Comics only; see VariantPicker.
  covers?: ComicCover[];
}

/** The physical copies of a title: each one's format, edition, and seasons or volumes. */
export function CopiesEditor({ initialCopies, onChange, ...options }: CopiesEditorProps) {
  const copyRows = useCopyRows(initialCopies, onChange);

  return (
    <CopyList {...copyRows}>
      {(copy, change) => <CopyDetailFields {...options} copy={copy} onChange={change} />}
    </CopyList>
  );
}

interface CopyDetailFieldsProps extends Omit<CopiesEditorProps, "initialCopies" | "onChange"> {
  copy: CopyFields;
  onChange: (copy: CopyFields) => void;
}

function CopyDetailFields({
  mediaType,
  copy,
  availablePlatforms,
  hasGameDetails,
  hasBarcode,
  seasonCount,
  releasedVolumes,
  covers = [],
  onChange,
}: CopyDetailFieldsProps) {
  const editionId = useId();

  return (
    <>
      {hasGameDetails ? (
        <PlatformSelect label="Platform" value={copy.format} onChange={(format) => onChange({ ...copy, format })} />
      ) : (
        <FormatPicker
          mediaType={mediaType}
          value={copy.format}
          availablePlatforms={availablePlatforms}
          onChange={(format) => onChange({ ...copy, format })}
        />
      )}

      {mediaType === "COMIC" && (
        <VariantPicker
          covers={covers}
          value={copy.variantName ?? null}
          onChange={(variant) =>
            onChange({ ...copy, variantName: variant?.name ?? null, variantCoverUrl: variant?.coverUrl ?? null })
          }
        />
      )}

      <div className="flex flex-col gap-1.5 text-sm">
        <label htmlFor={editionId} className="font-medium text-surface-foreground">
          Edition <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id={editionId}
          value={copy.edition ?? ""}
          maxLength={MAX_EDITION_LENGTH}
          onChange={(event) => onChange({ ...copy, edition: event.target.value || null })}
          placeholder="e.g. Collector's Edition"
        />
      </div>

      {hasGameDetails && <GameCopyFields copy={copy} onChange={onChange} />}
      {hasBarcode && <BarcodeField copy={copy} onChange={onChange} />}
      {mediaType === "TV" && (
        <SeasonPicker
          seasonCount={seasonCount}
          seasons={copy.seasons}
          completeSeries={copy.completeSeries}
          onChange={(selection) => onChange({ ...copy, ...selection })}
        />
      )}
      {mediaType === "MANGA" && (
        <VolumePicker
          released={releasedVolumes}
          volumes={copy.volumes ?? []}
          onChange={(volumes) => onChange({ ...copy, volumes })}
        />
      )}
    </>
  );
}
