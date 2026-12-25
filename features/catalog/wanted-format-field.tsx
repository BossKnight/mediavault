import { FormatPicker } from "@/features/catalog/format-picker";
import { formatLabel, type MediaType } from "@/types/media";

interface WantedFormatFieldProps {
  mediaType: MediaType;
  value: string | null;
  onChange: (format: string | null) => void;
  // Game only; see FormatPicker.
  availablePlatforms?: string[];
}

/** The format or platform a wishlist item is wanted in. */
export function WantedFormatField({ mediaType, ...picker }: WantedFormatFieldProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium text-surface-foreground">
        {formatLabel(mediaType)} you want <span className="font-normal text-muted-foreground">(optional)</span>
      </p>
      <FormatPicker mediaType={mediaType} {...picker} />
    </div>
  );
}
