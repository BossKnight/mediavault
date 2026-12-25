"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleChip } from "@/components/ui/toggle-chip";
import { volumeChoices, volumesBetween } from "@/lib/volumes";

const MORE_VOLUMES_STEP = 10;

/** Choosing a range takes two taps: "first", then the last one with `start` remembered. */
type RangeStep = null | "first" | { start: number };

interface VolumePickerProps {
  /** `undefined` while they're being looked up, `null` when they couldn't be. */
  released: number[] | null | undefined;
  volumes: number[];
  onChange: (volumes: number[]) => void;
}

function describePicker(range: RangeStep, count: number): string {
  if (range === "first") return "Tap the first volume of the range.";
  if (range) return `Volume ${range.start} is first. Now tap the last one.`;
  return count === 1 ? "1 volume selected" : `${count} volumes selected`;
}

/** Which volumes of a manga one copy holds, tapped one at a time or as a range. */
export function VolumePicker({ released, volumes, onChange }: VolumePickerProps) {
  const [extraChoices, setExtraChoices] = useState(0);
  // Kept from the first render, so unchoosing one doesn't remove its chip.
  const [initialVolumes] = useState(volumes);
  const [range, setRange] = useState<RangeStep>(null);
  const [firstRevealed, setFirstRevealed] = useState<number>();
  const { choices, hasMore } = volumeChoices(released ?? null, extraChoices, initialVolumes);

  function select(next: number[]) {
    onChange([...new Set(next)].sort((a, b) => a - b));
  }

  function tap(volume: number) {
    if (range === "first") {
      setRange({ start: volume });
    } else if (range) {
      select([...volumes, ...volumesBetween(choices, range.start, volume)]);
      setRange(null);
    } else {
      select(volumes.includes(volume) ? volumes.filter((chosen) => chosen !== volume) : [...volumes, volume]);
    }
  }

  function showMore() {
    const next = volumeChoices(released ?? null, extraChoices + MORE_VOLUMES_STEP, initialVolumes).choices;
    setFirstRevealed(next.find((volume) => !choices.includes(volume)));
    setExtraChoices(extraChoices + MORE_VOLUMES_STEP);
  }

  return (
    <fieldset className="flex flex-col gap-3 text-sm">
      <legend className="mb-1.5 font-medium text-surface-foreground">Volumes in this copy</legend>
      {released === undefined ? (
        <p className="text-xs text-muted-foreground">Checking which volumes are out...</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {released && released.length > 1 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => select([...volumes, ...released])}>
                Select all
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-pressed={range !== null}
              onClick={() => setRange(range ? null : "first")}
            >
              {range ? "Cancel range" : "Select a range"}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={volumes.length === 0} onClick={() => select([])}>
              Clear
            </Button>
          </div>
          <p role="status" className="text-xs text-muted-foreground">
            {describePicker(range, volumes.length)}
          </p>
          <div
            className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5"
            role="group"
            aria-label="Volumes"
          >
            {choices.map((volume) => (
              <ToggleChip
                key={volume}
                pressed={volumes.includes(volume) || (typeof range === "object" && range?.start === volume)}
                aria-label={`Volume ${volume}`}
                // The new chips come before "More volumes", so focus moves back to them.
                autoFocus={volume === firstRevealed}
                onClick={() => tap(volume)}
              >
                {volume}
              </ToggleChip>
            ))}
          </div>
          {hasMore && (
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={showMore}>
              More volumes
            </Button>
          )}
        </>
      )}
    </fieldset>
  );
}
