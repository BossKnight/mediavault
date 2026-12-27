import type { ComponentProps } from "react";
import { ListInput } from "@/components/ui/list-input";
import { isSameList } from "@/features/catalog/book-fields";

interface CorrectedListProps extends ComponentProps<typeof ListInput> {
  // What the provider says, which is used while the two match or the list is empty.
  automatic: string[];
}

/** One of a title's lists, filled in with what's known and open to the user's correction. */
export function CorrectedList({ automatic, ...input }: CorrectedListProps) {
  const canReset = automatic.length > 0 && !isSameList(input.values, automatic);

  return (
    <div className="flex flex-col gap-1.5">
      <ListInput {...input} />
      {canReset && (
        <button
          type="button"
          onClick={() => input.onChange(automatic)}
          className="focus-ring self-start rounded text-left text-xs text-muted-foreground hover:text-foreground"
        >
          Reset to “{automatic.join(", ")}”
        </button>
      )}
    </div>
  );
}
