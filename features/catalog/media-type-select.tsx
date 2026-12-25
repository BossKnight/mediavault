import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MEDIA_TYPES, MEDIA_TYPE_SECTION_LABELS, type MediaType } from "@/types/media";

interface MediaTypeSelectProps {
  id: string;
  value: MediaType;
  onChange: (type: MediaType) => void;
}

/** Chooses a media type by its section's name. Label it through `id`. */
export function MediaTypeSelect({ id, value, onChange }: MediaTypeSelectProps) {
  return (
    <Select value={value} onValueChange={(type) => onChange(type as MediaType)}>
      <SelectTrigger id={id} className="sm:w-56">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MEDIA_TYPES.map((type) => (
          <SelectItem key={type} value={type}>
            {MEDIA_TYPE_SECTION_LABELS[type]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
