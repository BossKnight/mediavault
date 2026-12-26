import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import type { CopyFields } from "@/lib/copies";
import { COMPLETENESS_LABELS, GAME_REGIONS, withCompleteness, withContents } from "@/lib/game-copy";
import type { Completeness } from "@/types/media";

interface GameCopyFieldsProps {
  copy: CopyFields;
  onChange: (copy: CopyFields) => void;
}

const COMPLETENESS_CHOICES = Object.entries(COMPLETENESS_LABELS) as [Completeness, string][];

/** The barcode, region and completeness of one copy of a game. */
export function GameCopyFields({ copy, onChange }: GameCopyFieldsProps) {
  const completenessId = useId();
  const { completeness = null, hasBox = false, hasManual = false } = copy;
  const contents = { completeness, hasBox, hasManual };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          label="Barcode"
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          value={copy.barcode ?? ""}
          onChange={(event) => onChange({ ...copy, barcode: event.target.value || null })}
        />
        <ChoiceSelect
          label="Region"
          value={copy.region ?? null}
          choices={GAME_REGIONS}
          onChange={(region) => onChange({ ...copy, region })}
        />
      </div>
      <div role="group" aria-labelledby={completenessId} className="flex flex-col gap-2 text-sm">
        <span id={completenessId} className="font-medium text-surface-foreground">
          Completeness
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex gap-2">
            {COMPLETENESS_CHOICES.map(([choice, label]) => (
              <ToggleChip
                key={choice}
                pressed={completeness === choice}
                onClick={() =>
                  onChange({ ...copy, ...withCompleteness(contents, completeness === choice ? null : choice) })
                }
              >
                {label}
              </ToggleChip>
            ))}
          </div>
          <div className="flex gap-4">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 sm:min-h-8">
              <Checkbox
                checked={hasBox}
                onChange={(event) => onChange({ ...copy, ...withContents(contents, { hasBox: event.target.checked }) })}
              />
              Box
            </label>
            <label className="flex min-h-10 cursor-pointer items-center gap-2 sm:min-h-8">
              <Checkbox
                checked={hasManual}
                onChange={(event) =>
                  onChange({ ...copy, ...withContents(contents, { hasManual: event.target.checked }) })
                }
              />
              Manual
            </label>
          </div>
        </div>
      </div>
    </>
  );
}
