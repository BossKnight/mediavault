import { useId } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Radix Select keeps the empty string for "nothing chosen", so this can't be blank.
const NOT_SET = "not-set";

interface ChoiceSelectProps {
  label: string;
  value: string | null;
  choices: readonly string[];
  // How a choice is shown, where that differs.
  nameOf?: (choice: string) => string;
  canClear?: boolean;
  onChange: (choice: string | null) => void;
}

/** A menu of fixed choices, or none of them. */
export function ChoiceSelect({ label, value, choices, nameOf = (choice) => choice, canClear = true, onChange }: ChoiceSelectProps) {
  const labelId = useId();

  return (
    <div className="flex min-w-0 flex-col gap-1.5 text-sm">
      <span id={labelId} className="font-medium text-surface-foreground">
        {label}
      </span>
      <Select value={value ?? NOT_SET} onValueChange={(choice) => onChange(choice === NOT_SET ? null : choice)}>
        <SelectTrigger aria-labelledby={labelId}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {canClear && <SelectItem value={NOT_SET}>Not set</SelectItem>}
          {choices.map((choice) => (
            <SelectItem key={choice} value={choice}>
              {nameOf(choice)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
