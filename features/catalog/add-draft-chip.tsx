import { X } from "@/components/ui/icons";

interface AddDraftChipProps {
  title: string;
  onPreload: () => void;
  onResume: () => void;
  onDismiss: () => void;
}

/**
 * Offers a pick that was left unsaved. Below lg it gets a row of its own under
 * the toolbar (which wraps while it's there); from lg up it sits before the
 * Add item button. The zero width keeps a long title from widening that toolbar, and the max width caps it beside the button.
 */
export function AddDraftChip({ title, onPreload, onResume, onDismiss }: AddDraftChipProps) {
  return (
    <div
      data-add-draft
      className="col-span-3 flex w-full min-w-0 items-center rounded-full border border-border bg-surface text-sm sm:order-last sm:w-0 sm:min-w-full lg:order-none lg:w-auto lg:min-w-0 lg:max-w-[16rem]"
    >
      <button
        type="button"
        className="focus-ring min-w-0 flex-1 truncate rounded-l-full py-1.5 pl-3 pr-1 text-left text-surface-foreground hover:underline"
        onPointerEnter={onPreload}
        onFocus={onPreload}
        onClick={onResume}
      >
        Finish adding <span className="font-medium">“{title}”</span>
      </button>
      <button
        type="button"
        aria-label={`Dismiss, don't add “${title}”`}
        className="focus-ring shrink-0 rounded-r-full py-1.5 pl-1 pr-2.5 text-muted-foreground hover:text-surface-foreground"
        onClick={onDismiss}
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
