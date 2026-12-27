import { useState } from "react";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import { normalizePlatforms } from "@/lib/platforms";
import { platformName } from "@/types/media";

interface FormatSelectProps {
  label: string;
  value: string | null;
  // The usual formats for titles of this type.
  formats: readonly string[];
  onChange: (format: string | null) => void;
}

/** The format of a book, comic or manga, owned or wanted. */
export function FormatSelect({ label, value, formats, onChange }: FormatSelectProps) {
  // Fixed when it mounts, so a stored format outside the usual list stays on offer.
  const [choices] = useState(() => normalizePlatforms([...formats, ...(value ? [value] : [])]));
  const listed = choices.find((choice) => choice.toLowerCase() === value?.toLowerCase()) ?? null;

  return <ChoiceSelect label={label} value={listed} choices={choices} nameOf={platformName} onChange={onChange} />;
}
