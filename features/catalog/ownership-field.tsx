import { useId } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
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
      <SegmentedControl
        labelledBy={labelId}
        options={OWNERSHIP_OPTIONS}
        labels={OWNERSHIP_STATUS_LABELS}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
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
