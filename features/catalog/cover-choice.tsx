import { X } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

interface CoverChoiceProps {
  // The set only one of can be checked.
  group: string;
  label: string;
  // Shown after the label, such as "(cover)".
  note?: string;
  // null when the title has no cover of its own.
  pictureUrl: string | null;
  // The frame's width over its height.
  shape: number;
  checked: boolean;
  onSelect: () => void;
  // Left out for a picture that can't be removed.
  onRemove?: () => void;
}

/** A picture to pick as the cover, over its radio button. */
export function CoverChoice({ group, label, note, pictureUrl, shape, checked, onSelect, onRemove }: CoverChoiceProps) {
  return (
    <div className="relative">
      <label className="flex cursor-pointer flex-col gap-1.5">
        <span
          style={{ aspectRatio: shape }}
          className={cn(
            "flex items-center justify-center overflow-hidden bg-surface-raised text-xs text-muted-foreground rounded-lg border-2 hover:border-muted-foreground has-[+span>input:focus-visible]:ring-2 has-[+span>input:focus-visible]:ring-accent",
            checked ? "border-accent hover:border-accent" : "border-border",
          )}
        >
          {pictureUrl ? (
            // CoverFrame would pull a second copy of next/image into the vault's first load.
            // eslint-disable-next-line @next/next/no-img-element -- a small preview, already at its address
            <img src={pictureUrl} alt="" loading="lazy" className="h-full w-full object-contain" />
          ) : (
            <span aria-hidden="true">No cover</span>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-surface-foreground">
          <input
            type="radio"
            name={group}
            checked={checked}
            onChange={onSelect}
            className="h-4 w-4 shrink-0 accent-accent"
          />
          {[label, note].filter(Boolean).join(" ")}
        </span>
      </label>
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${label.toLowerCase()}`}
          onClick={onRemove}
          className="focus-ring absolute right-1 top-1 rounded-full bg-black/70 p-2 text-white hover:bg-black disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
