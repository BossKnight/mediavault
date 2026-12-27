import { useState } from "react";
import { ChoiceSelect } from "@/features/catalog/choice-select";
import { normalizePlatforms } from "@/lib/platforms";
import { BOOK_FORMATS, platformName } from "@/types/media";

interface BookFormatSelectProps {
  label: string;
  value: string | null;
  onChange: (format: string | null) => void;
}

/** The format of a book, owned or wanted. */
export function BookFormatSelect({ label, value, onChange }: BookFormatSelectProps) {
  // Fixed when it mounts, so a stored format outside the usual list stays on offer.
  const [choices] = useState(() => normalizePlatforms([...BOOK_FORMATS, ...(value ? [value] : [])]));
  const listed = choices.find((choice) => choice.toLowerCase() === value?.toLowerCase()) ?? null;

  return <ChoiceSelect label={label} value={listed} choices={choices} nameOf={platformName} onChange={onChange} />;
}
