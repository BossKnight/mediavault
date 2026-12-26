import { useId } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { BOOK_KIND_LABELS, bookKindLabel, type BookKind } from "@/types/media";

const BOOK_KINDS: BookKind[] = ["FICTION", "NONFICTION"];

interface BookKindFieldProps {
  // What the title and subjects say, or null when they don't.
  automatic: BookKind | null;
  // The user's own choice, or null to follow the automatic one.
  value: BookKind | null;
  disabled: boolean;
  onChange: (value: BookKind | null) => void;
}

/** Whether a book is fiction, for when the automatic answer is wrong or missing. */
export function BookKindField({ automatic, value, disabled, onChange }: BookKindFieldProps) {
  const labelId = useId();

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span id={labelId} className="font-medium text-surface-foreground">
        Category
      </span>
      <SegmentedControl
        labelledBy={labelId}
        options={BOOK_KINDS}
        labels={BOOK_KIND_LABELS}
        value={value ?? automatic}
        disabled={disabled}
        onChange={onChange}
      />
      {value === null ? (
        <p className="text-xs text-muted-foreground">
          {automatic ? "Set automatically. Choose the other if it’s wrong." : "Not set. Choose one to file this book."}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          className="focus-ring self-start rounded text-left text-xs text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
        >
          Reset to automatic ({bookKindLabel(automatic)})
        </button>
      )}
    </div>
  );
}
