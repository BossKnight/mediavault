import { Input } from "@/components/ui/input";
import { useSortNeighbors } from "@/features/catalog/use-sort-neighbors";
import { MAX_TITLE_LENGTH, type SortNeighbors } from "@/types/media";

interface SortTitleFieldProps {
  entryId: string;
  value: string;
  onChange: (value: string) => void;
}

function describePlace({ previous, next }: SortNeighbors) {
  if (previous && next) return <>Goes after <strong>{previous}</strong> and before <strong>{next}</strong>.</>;
  if (previous) return <>Goes last, after <strong>{previous}</strong>.</>;
  if (next) return <>Goes first, before <strong>{next}</strong>.</>;
  return "Nothing else is in this section yet.";
}

/** The text a title is sorted by, with the titles that would put it between. */
export function SortTitleField({ entryId, value, onChange }: SortTitleFieldProps) {
  const answer = useSortNeighbors(entryId, value);

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-surface-foreground">Sort title</span>
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Automatic"
          maxLength={MAX_TITLE_LENGTH}
          aria-describedby="sort-title-hint"
        />
      </label>
      <span id="sort-title-hint" className="text-xs text-muted-foreground">
        Only changes where it sorts, not the title you see. Leave blank for automatic.
      </span>
      <div role="status">
        {answer && (
          <p className="break-words rounded-lg bg-accent-muted px-3 py-2 text-accent-muted-foreground">
            {answer.neighbors
              ? describePlace(answer.neighbors)
              : "Couldn’t check where it goes. You can still save it."}
          </p>
        )}
      </div>
    </div>
  );
}
