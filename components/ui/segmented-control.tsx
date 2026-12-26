import { cn } from "@/lib/utils";

interface SegmentedControlProps<Option extends string> {
  // The id of the element that names the choice.
  labelledBy: string;
  options: readonly Option[];
  labels: Record<Option, string>;
  // null while nothing is chosen.
  value: Option | null;
  disabled: boolean;
  onChange: (value: Option) => void;
}

/** A row of buttons for picking one of a few options. */
export function SegmentedControl<Option extends string>({
  labelledBy,
  options,
  labels,
  value,
  disabled,
  onChange,
}: SegmentedControlProps<Option>) {
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="flex gap-1 rounded-lg border border-border bg-surface p-1"
    >
      {options.map((option) => (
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
          {labels[option]}
        </button>
      ))}
    </div>
  );
}
