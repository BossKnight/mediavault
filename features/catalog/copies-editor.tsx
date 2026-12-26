"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookPrintingFields } from "@/features/catalog/book-printing-fields";
import { FormatPicker } from "@/features/catalog/format-picker";
import { GameCopyFields } from "@/features/catalog/game-copy-fields";
import { PlatformSelect } from "@/features/catalog/platform-select";
import { SeasonPicker } from "@/features/catalog/season-picker";
import type { ComicCover } from "@/features/catalog/use-comic-covers";
import { VariantPicker } from "@/features/catalog/variant-picker";
import { VolumePicker } from "@/features/catalog/volume-picker";
import type { CopyFields } from "@/lib/copies";
import { MAX_COPIES, MAX_EDITION_LENGTH, type MediaType } from "@/types/media";

export const BLANK_COPY: CopyFields = { format: null, edition: null, seasons: [], completeSeries: false };

interface CopiesEditorProps {
  mediaType: MediaType;
  // Read once, when the editor mounts; edits are reported through onChange.
  initialCopies: CopyFields[];
  onChange: (copies: CopyFields[]) => void;
  availablePlatforms?: string[];
  // Games only: picks each copy's platform from a menu instead of buttons, and
  // offers its barcode, region and completeness.
  hasGameDetails?: boolean;
  // Books only: offers each copy's ISBN, publisher, pages and publication date.
  // An item added by hand has them only as typed.
  printings?: "looked-up" | "typed";
  // TV only; see SeasonPicker.
  seasonCount?: number | null;
  // Manga only; see VolumePicker.
  releasedVolumes?: number[] | null;
  // Comics only; see VariantPicker.
  covers?: ComicCover[];
}

/**
 * The physical copies of a title: each one's format, edition, and seasons or volumes. A
 * copy left blank isn't saved, so an empty list starts with a blank one
 * ready to fill in.
 */
export function CopiesEditor({
  mediaType,
  initialCopies,
  onChange,
  availablePlatforms,
  hasGameDetails,
  printings,
  seasonCount,
  releasedVolumes,
  covers,
}: CopiesEditorProps) {
  const [rows, setRows] = useState(() =>
    (initialCopies.length > 0 ? initialCopies : [BLANK_COPY]).map((copy, index) => ({ key: index, copy })),
  );
  const nextKey = useRef(rows.length);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  function update(next: typeof rows) {
    setRows(next);
    onChange(next.map(({ copy }) => copy));
  }

  function removeRow(key: number) {
    update(rows.filter((row) => row.key !== key));
    // The pressed button goes away with its row; keep focus in the editor.
    addButtonRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      {rows.map(({ key, copy }, index) => (
        <CopyRow
          key={key}
          label={rows.length > 1 ? `Copy ${index + 1}` : "Your copy"}
          mediaType={mediaType}
          copy={copy}
          availablePlatforms={availablePlatforms}
          hasGameDetails={hasGameDetails}
          printings={printings}
          seasonCount={seasonCount}
          releasedVolumes={releasedVolumes}
          covers={covers}
          onChange={(changed) => update(rows.map((row) => (row.key === key ? { key, copy: changed } : row)))}
          onRemove={() => removeRow(key)}
        />
      ))}
      <Button
        ref={addButtonRef}
        type="button"
        variant="secondary"
        size="sm"
        className="self-start"
        disabled={rows.length >= MAX_COPIES}
        onClick={() => update([...rows, { key: nextKey.current++, copy: BLANK_COPY }])}
      >
        {rows.length > 0 ? "Add another copy" : "Add a copy"}
      </Button>
    </div>
  );
}

interface CopyRowProps {
  label: string;
  mediaType: MediaType;
  copy: CopyFields;
  availablePlatforms?: string[];
  hasGameDetails?: boolean;
  printings?: "looked-up" | "typed";
  seasonCount?: number | null;
  releasedVolumes?: number[] | null;
  covers?: ComicCover[];
  onChange: (copy: CopyFields) => void;
  onRemove: () => void;
}

function CopyRow({
  label,
  mediaType,
  copy,
  availablePlatforms,
  hasGameDetails,
  printings,
  seasonCount,
  releasedVolumes,
  covers = [],
  onChange,
  onRemove,
}: CopyRowProps) {
  const labelId = useId();
  const editionId = useId();

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-4 rounded-lg border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-medium text-surface-foreground">
          {label}
        </span>
        <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${label.toLowerCase()}`} onClick={onRemove}>
          Remove
        </Button>
      </div>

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
      {printings && (
        <BookPrintingFields copy={copy} isLookedUp={printings === "looked-up"} onChange={onChange} />
      )}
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
    </div>
  );
}
