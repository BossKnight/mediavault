import { useId } from "react";
import { cn } from "@/lib/utils";
import { OWNERSHIP_STATUS_LABELS, type OwnershipStatus } from "@/types/media";

const OWNERSHIP_OPTIONS: OwnershipStatus[] = ["OWNED", "WISHLIST"];

interface OwnershipFieldProps {
  value: OwnershipStatus;
  // Where the item is now; picking the other list moves it on save.
  saved: OwnershipStatus;
  disabled: boolean;
  onChange: (value: OwnershipStatus) => void;
}

export function OwnershipField({ value, saved, disabled, onChange }: OwnershipFieldProps) {
  const labelId = useId();

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span id={labelId} className="font-medium text-surface-foreground">
        Ownership
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex gap-1 rounded-lg border border-border bg-surface p-1"
      >
        {OWNERSHIP_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            disabled={disabled}
            aria-pressed={value === option}
            className={cn(
              "focus-ring min-h-10 flex-1 rounded-md py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60",
              value === option
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-surface-foreground",
            )}
          >
            {OWNERSHIP_STATUS_LABELS[option]}
          </button>
        ))}
      </div>
      {value !== saved && (
        <p className="text-xs text-muted-foreground">
          {value === "OWNED"
            ? "Saving moves this to your vault. Set its rating and copies below first if you like."
            : "Saving moves this to your wishlist."}
        </p>
      )}
    </div>
  );
}
