import { Input } from "@/components/ui/input";
import { PhotoFields } from "@/features/catalog/photo-fields";
import type { useNewItemPhotos } from "@/features/catalog/use-new-item-photos";
import { releaseDateToYear, yearToReleaseDate } from "@/lib/manual-item";
import type { UnifiedSearchResult } from "@/types/media";

interface ManualItemFieldsProps {
  item: UnifiedSearchResult;
  photos: ReturnType<typeof useNewItemPhotos>;
  disabled: boolean;
  onChange: (item: UnifiedSearchResult) => void;
}

/** The title, year and photos of an item no provider lists. */
export function ManualItemFields({ item, photos, disabled, onChange }: ManualItemFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] gap-4 text-sm">
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-surface-foreground">Title</span>
          <Input
            autoFocus
            required
            value={item.title}
            disabled={disabled}
            onChange={(event) => onChange({ ...item, title: event.target.value })}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-medium text-surface-foreground">Year</span>
          <Input
            inputMode="numeric"
            maxLength={4}
            placeholder="Optional"
            value={releaseDateToYear(item.releaseDate)}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...item, releaseDate: yearToReleaseDate(event.target.value.replace(/\D/g, "")) })
            }
          />
        </label>
      </div>
      <PhotoFields
        title={item}
        photos={photos.edits}
        coverUrl={photos.coverUrl}
        disabled={disabled}
        onCoverUrlChange={photos.setCoverUrl}
      />
    </>
  );
}
