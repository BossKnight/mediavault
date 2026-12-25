"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { seasonChoices } from "@/lib/seasons";

const MORE_SEASONS_STEP = 10;

export interface SeasonSelection {
  seasons: number[];
  completeSeries: boolean;
}

interface SeasonPickerProps extends SeasonSelection {
  /**
   * How many seasons the show has. `undefined` while that's still being
   * looked up, `null` when it couldn't be.
   */
  seasonCount: number | null | undefined;
  onChange: (selection: SeasonSelection) => void;
}

/**
 * Which seasons of a show one copy holds. Seasons are tapped rather than typed:
 * phone keyboards leave their number page after each space.
 */
export function SeasonPicker({ seasonCount, seasons, completeSeries, onChange }: SeasonPickerProps) {
  const [extraChoices, setExtraChoices] = useState(0);
  // Kept from the first render, so unchoosing one doesn't remove its chip.
  const [initialSeasons] = useState(seasons);
  const { choices, hasMore } = seasonChoices(seasonCount ?? null, extraChoices, initialSeasons);
  const [firstRevealed, setFirstRevealed] = useState<number>();

  function showMore() {
    const next = seasonChoices(seasonCount ?? null, extraChoices + MORE_SEASONS_STEP, initialSeasons).choices;
    setFirstRevealed(next.find((season) => !choices.includes(season)));
    setExtraChoices(extraChoices + MORE_SEASONS_STEP);
  }

  function toggle(season: number) {
    const next = seasons.includes(season) ? seasons.filter((s) => s !== season) : [...seasons, season];
    onChange({ seasons: next.sort((a, b) => a - b), completeSeries: false });
  }

  return (
    <fieldset className="flex flex-col gap-2 text-sm">
      <legend className="mb-1.5 font-medium text-surface-foreground">Seasons in this copy</legend>
      <label className="flex cursor-pointer items-center gap-2">
        <Checkbox
          checked={completeSeries}
          onChange={(event) => onChange({ seasons, completeSeries: event.target.checked })}
        />
        <span className="text-surface-foreground">Complete series (every season)</span>
      </label>

      {!completeSeries && seasonCount === undefined && (
        <p className="text-xs text-muted-foreground">Checking how many seasons it has...</p>
      )}

      {!completeSeries && seasonCount !== undefined && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Seasons">
          {choices.map((season) => (
            <ToggleChip
              key={season}
              pressed={seasons.includes(season)}
              aria-label={`Season ${season}`}
              // The new chips come before "More seasons", so focus moves back to them.
              autoFocus={season === firstRevealed}
              onClick={() => toggle(season)}
            >
              {season}
            </ToggleChip>
          ))}
          {hasMore && (
            <Button type="button" variant="ghost" size="sm" onClick={showMore}>
              More seasons
            </Button>
          )}
        </div>
      )}
    </fieldset>
  );
}
