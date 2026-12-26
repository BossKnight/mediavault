"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { ToggleChip } from "@/components/ui/toggle-chip";
import {
  COMMON_GAME_PLATFORMS,
  MAX_PLATFORM_LENGTH,
  canonicalPlatform,
  normalizePlatforms,
  withJapanesePlatforms,
} from "@/lib/platforms";
import {
  BOOK_FORMATS,
  COMIC_FORMATS,
  MANGA_FORMATS,
  PHYSICAL_FORMATS,
  formatLabel,
  platformName,
  type MediaType,
} from "@/types/media";

interface FormatPickerProps {
  mediaType: MediaType;
  value: string | null;
  onChange: (format: string | null) => void;
  /** Game only: the platforms the game came out on, offered as choices. */
  availablePlatforms?: string[];
}

function knownFormats(mediaType: MediaType, availablePlatforms: string[] | undefined): readonly string[] {
  if (mediaType === "BOOK") return BOOK_FORMATS;
  if (mediaType === "COMIC") return COMIC_FORMATS;
  if (mediaType === "MANGA") return MANGA_FORMATS;
  if (mediaType !== "GAME") return PHYSICAL_FORMATS;
  return availablePlatforms?.length ? withJapanesePlatforms(availablePlatforms) : COMMON_GAME_PLATFORMS;
}

const isSameFormat = (a: string, b: string) =>
  canonicalPlatform(a).toLowerCase() === canonicalPlatform(b).toLowerCase();

/** One copy's format, or platform for a game: a chip each, plus typing for other platforms. */
export function FormatPicker({ mediaType, value, onChange, availablePlatforms }: FormatPickerProps) {
  const otherId = useId();
  // Fixed when the picker mounts, so choosing never moves a chip. A stored
  // format outside the usual list gets a chip too, so it can be seen.
  const [choices] = useState(() =>
    normalizePlatforms([...knownFormats(mediaType, availablePlatforms), ...(value ? [value] : [])]),
  );
  const isChoice = value !== null && choices.some((choice) => isSameFormat(choice, value));

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={formatLabel(mediaType)} className="flex flex-wrap gap-1.5">
        {choices.map((choice) => {
          const pressed = value !== null && isSameFormat(choice, value);
          return (
            <ToggleChip key={choice} pressed={pressed} onClick={() => onChange(pressed ? null : choice)}>
              {platformName(choice)}
            </ToggleChip>
          );
        })}
      </div>
      {mediaType === "GAME" && (
        <div className="flex flex-col gap-1.5 text-sm">
          <label htmlFor={otherId} className="text-surface-foreground">
            Other platform
          </label>
          <Input
            id={otherId}
            value={isChoice ? "" : (value ?? "")}
            maxLength={MAX_PLATFORM_LENGTH}
            onChange={(event) => onChange(event.target.value || null)}
            placeholder="e.g. Atari Lynx"
          />
        </div>
      )}
    </div>
  );
}
