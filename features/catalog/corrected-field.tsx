import { Input } from "@/components/ui/input";

interface CorrectedFieldProps {
  label: string;
  value: string;
  // What the provider says, which is used while the two match.
  automatic: string;
  maxLength: number;
  onChange: (value: string) => void;
}

/** One of a title's details, filled in with what's known and open to the user's correction. */
export function CorrectedField({ label, value, automatic, maxLength, onChange }: CorrectedFieldProps) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">{label}</span>
        <Input value={value} maxLength={maxLength} onChange={(event) => onChange(event.target.value)} />
      </label>
      {automatic && value.trim() !== automatic && (
        <button
          type="button"
          onClick={() => onChange(automatic)}
          className="focus-ring self-start rounded text-left text-xs text-muted-foreground hover:text-foreground"
        >
          Reset to “{automatic}”
        </button>
      )}
    </div>
  );
}
