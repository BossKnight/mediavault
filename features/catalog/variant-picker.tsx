import { useId } from "react";
import { Input } from "@/components/ui/input";
import { CoverImage } from "@/features/catalog/cover-image";
import type { ComicCover } from "@/features/catalog/use-comic-covers";
import { cn } from "@/lib/utils";
import { type ComicVariant, MAX_VARIANT_NAME_LENGTH } from "@/types/media";

interface VariantPickerProps {
  covers: ComicCover[];
  // null for the standard cover.
  value: string | null;
  onChange: (variant: ComicVariant | null) => void;
}

/** Which cover one copy of a comic has: tapped, or typed when it isn't among them. */
export function VariantPicker({ covers, value, onChange }: VariantPickerProps) {
  const nameId = useId();
  const isListed = value !== null && covers.some(({ name }) => name === value);

  return (
    <div className="flex flex-col gap-3 text-sm">
      {covers.length > 0 && (
        <div role="group" aria-label="Cover" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {covers.map((cover) => (
            <CoverChoice
              key={cover.name}
              cover={cover}
              pressed={cover.name === value}
              onClick={() => onChange(cover.name === null ? null : { name: cover.name, coverUrl: cover.coverUrl })}
            />
          ))}
        </div>
      )}
      {/* The buttons cut long names short, often before what sets them apart. */}
      {isListed && <p className="break-words text-muted-foreground">{value}</p>}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={nameId} className="font-medium text-surface-foreground">
          {covers.length > 0 ? "Another variant" : "Variant"}{" "}
          <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <Input
          id={nameId}
          value={isListed ? "" : (value ?? "")}
          maxLength={MAX_VARIANT_NAME_LENGTH}
          onChange={({ target }) => onChange(target.value ? { name: target.value, coverUrl: null } : null)}
          placeholder="e.g. Mary Jane Variant C"
        />
      </div>
    </div>
  );
}

interface CoverChoiceProps {
  cover: ComicCover;
  pressed: boolean;
  onClick: () => void;
}

function CoverChoice({ cover: { name, coverUrl }, pressed, onClick }: CoverChoiceProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={name ?? undefined}
      onClick={onClick}
      className={cn(
        "focus-ring flex flex-col gap-1.5 rounded-lg border p-1.5 text-left text-xs transition-colors",
        pressed
          ? "border-accent bg-accent-muted text-accent-muted-foreground"
          : "border-border text-muted-foreground hover:border-muted-foreground hover:text-foreground",
      )}
    >
      <span className="relative aspect-[2/3] w-full overflow-hidden rounded bg-surface-raised">
        {coverUrl && <CoverImage src={coverUrl} sizes="112px" className="object-cover" />}
      </span>
      <span className="line-clamp-3 break-words">{name ?? "Standard cover"}</span>
    </button>
  );
}
