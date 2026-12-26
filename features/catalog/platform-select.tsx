import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALL_GAME_PLATFORMS, MAX_PLATFORM_LENGTH, canonicalPlatform, normalizePlatforms } from "@/lib/platforms";
import { platformName } from "@/types/media";

// Radix Select keeps the empty string for "nothing chosen", so these can't be blank.
const NOT_SET = "not-set";
const OTHER = "other";

interface PlatformSelectProps {
  label: string;
  value: string | null;
  onChange: (platform: string | null) => void;
}

/** A game copy's platform, from a list or typed in. */
export function PlatformSelect({ label, value, onChange }: PlatformSelectProps) {
  const labelId = useId();
  const otherId = useId();
  // Fixed when it mounts, so a stored platform outside the usual list stays on offer.
  const [choices] = useState(() => normalizePlatforms([...ALL_GAME_PLATFORMS, ...(value ? [value] : [])]));
  const [isTyping, setIsTyping] = useState(false);
  const listed = value && choices.find((choice) => choice.toLowerCase() === canonicalPlatform(value).toLowerCase());
  const isOther = isTyping || Boolean(value && !listed);

  function choose(choice: string) {
    setIsTyping(choice === OTHER);
    onChange(choice === OTHER || choice === NOT_SET ? null : choice);
  }

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <span id={labelId} className="font-medium text-surface-foreground">
        {label}
      </span>
      <Select value={isOther ? OTHER : (listed ?? NOT_SET)} onValueChange={choose}>
        <SelectTrigger aria-labelledby={labelId}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NOT_SET}>Not set</SelectItem>
          {choices.map((choice) => (
            <SelectItem key={choice} value={choice}>
              {platformName(choice)}
            </SelectItem>
          ))}
          <SelectItem value={OTHER}>Other platform</SelectItem>
        </SelectContent>
      </Select>
      {isOther && (
        <>
          <label htmlFor={otherId} className="mt-1.5 font-medium text-surface-foreground">
            Other platform
          </label>
          <Input
            id={otherId}
            value={value ?? ""}
            maxLength={MAX_PLATFORM_LENGTH}
            onChange={(event) => {
              setIsTyping(true);
              onChange(event.target.value || null);
            }}
            placeholder="e.g. Atari Lynx"
          />
        </>
      )}
    </div>
  );
}
