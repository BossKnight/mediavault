import { cn } from "@/lib/utils";

export type ScanMode = "add" | "check";

const MODES: { value: ScanMode; label: string }[] = [
  { value: "add", label: "Add to vault" },
  { value: "check", label: "Do I own it?" },
];

interface ScanModeSwitchProps {
  value: ScanMode;
  onChange: (mode: ScanMode) => void;
}

/** Chooses between adding what's scanned and only checking for it. */
export function ScanModeSwitch({ value, onChange }: ScanModeSwitchProps) {
  return (
    <div role="group" aria-label="Scan to" className="grid grid-cols-2 gap-1 rounded-lg border border-border p-1 sm:w-80">
      {MODES.map((mode) => (
        <button
          key={mode.value}
          type="button"
          aria-pressed={value === mode.value}
          onClick={() => onChange(mode.value)}
          className={cn(
            "focus-ring min-h-10 rounded-md px-3 text-sm font-medium transition-colors",
            value === mode.value ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-surface-foreground",
          )}
        >
          {mode.label}
        </button>
      ))}
    </div>
  );
}
