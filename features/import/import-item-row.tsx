import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CoverImage } from "@/features/catalog/cover-image";
import { resultMeta } from "@/features/catalog/search-result";
import type { SaveOutcome } from "@/features/import/import-requests";
import type { ImportItem } from "@/features/import/use-import";
import type { UnifiedSearchResult } from "@/types/media";

const OUTCOME_LABELS: Record<SaveOutcome, string> = {
  added: "Added",
  "copy-added": "Added as another copy",
  "volumes-added": "Added to the volumes you have",
  moved: "Moved from your wishlist",
  "barcode-saved": "Barcode saved to the copy you have",
  "already-there": "Already in your vault",
};

interface ImportItemRowProps {
  item: ImportItem;
  // What the title was found from, to compare with it.
  source: string;
  // What to know before adding it.
  note?: string | null;
  dismissLabel: "Skip" | "Remove";
  // While titles are being added.
  isLocked: boolean;
  onConfirm: (result: UnifiedSearchResult) => void;
  // Asked instead of offering the match as it is.
  question?: ReactNode;
  onChange: () => void;
  onDismiss: () => void;
}

/** One title to add: a line of a list or a scan, with the title it matched. */
export function ImportItemRow({
  item,
  source,
  note,
  dismissLabel,
  isLocked,
  onConfirm,
  question,
  onChange,
  onDismiss,
}: ImportItemRowProps) {
  const { row, status, result, outcome, error } = item;
  const coverUrl = result?.variant?.coverUrl ?? result?.coverUrl;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="relative h-[72px] w-12 shrink-0 overflow-hidden rounded bg-surface-raised">
          {coverUrl && <CoverImage src={coverUrl} sizes="48px" className="object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-foreground">{result ? result.title : "No match found"}</p>
          {result && <p className="text-sm text-muted-foreground">{resultMeta(result)}</p>}
          <p className="break-words text-sm text-muted-foreground">{source}</p>
          {note && <p className="text-sm font-medium text-foreground">{note}</p>}
          {outcome && <p className="text-sm text-success">{OUTCOME_LABELS[outcome]}</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
          {status === "check" && question}
        </div>
      </div>
      {status !== "saved" && (
        <div className="flex shrink-0 gap-2">
          {status === "check" && result && !question && (
            <Button size="sm" disabled={isLocked} aria-label={`Use ${result.title}`} onClick={() => onConfirm(result)}>
              Use this
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            disabled={isLocked}
            aria-label={`${result ? "Change the match" : "Search"} for ${row.title}`}
            onClick={onChange}
          >
            {result ? "Change" : "Search"}
          </Button>
          {status !== "skipped" && (
            <Button
              size="sm"
              variant="ghost"
              disabled={isLocked}
              aria-label={`${dismissLabel} ${row.title}`}
              onClick={onDismiss}
            >
              {dismissLabel}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
