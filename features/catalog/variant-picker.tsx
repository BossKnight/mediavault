import { useId } from "react";
import { Input } from "@/components/ui/input";
import { CoverChoice } from "@/features/catalog/cover-choice";
import type { ComicCover } from "@/features/catalog/use-comic-covers";
import { type ComicVariant, MAX_VARIANT_NAME_LENGTH } from "@/types/media";

// Its own copy: importing cover-shape here makes the vault page load its image code twice.
const COMIC_COVER_SHAPE = 2 / 3;

interface VariantPickerProps {
  covers: ComicCover[];
  // null for the standard cover.
  value: string | null;
  onChange: (variant: ComicVariant | null) => void;
}

/** The covers a comic was sold with, to tap the one a copy has. */
export function VariantCovers({ covers, value, onChange }: VariantPickerProps) {
  const groupId = useId();

  return (
    <fieldset className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      <legend className="mb-1.5 font-medium text-surface-foreground">Cover</legend>
      {covers.map(({ name, coverUrl }) => (
        <CoverChoice
          key={name}
          group={groupId}
          label={name ?? "Standard cover"}
          pictureUrl={coverUrl}
          shape={COMIC_COVER_SHAPE}
          checked={name === value}
          onSelect={() => onChange(name === null ? null : { name, coverUrl })}
        />
      ))}
    </fieldset>
  );
}

/** Which cover one copy of a comic has: tapped, or typed when it isn't among them. */
export function VariantPicker({ covers, value, onChange }: VariantPickerProps) {
  const nameId = useId();
  const isListed = value !== null && covers.some(({ name }) => name === value);

  return (
    <div className="flex flex-col gap-3 text-sm">
      {covers.length > 0 && <VariantCovers covers={covers} value={value} onChange={onChange} />}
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
