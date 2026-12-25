import { Button } from "@/components/ui/button";
import { CoverImage } from "@/features/catalog/cover-image";
import { resultMeta } from "@/features/catalog/search-result";
import type { SaveOutcome } from "@/features/import/import-requests";
import type { ImportItem } from "@/features/import/use-import";
import type { ImportRow } from "@/lib/import/parse-list";
import { describeSeasons } from "@/lib/seasons";
import { MEDIA_TYPE_LABELS, type UnifiedSearchResult } from "@/types/media";

const OUTCOME_LABELS: Record<SaveOutcome, string> = {
  added: "Added",
  "copy-added": "Added as another copy",
  moved: "Moved from your wishlist",
  "already-there": "Already in your vault",
};

/** The list's own words, to compare with the match: "“Alien” · Movie · 1979 · DVD". */
function describeRow({ title, mediaType, year, copies }: ImportRow): string {
  const details = copies.flatMap(({ format, edition, seasons, completeSeries }) => [
    format,
    edition,
    describeSeasons(seasons, completeSeries),
  ]);
  return [`“${title}”`, MEDIA_TYPE_LABELS[mediaType], year, ...new Set(details)].filter(Boolean).join(" · ");
}

interface ImportItemRowProps {
  item: ImportItem;
  // While titles are being added.
  isLocked: boolean;
  onConfirm: (result: UnifiedSearchResult) => void;
  onChange: () => void;
  onSkip: () => void;
}

/** One line of the list with the title it matched. */
export function ImportItemRow({ item, isLocked, onConfirm, onChange, onSkip }: ImportItemRowProps) {
  const { row, status, result, outcome, error } = item;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="relative h-[72px] w-12 shrink-0 overflow-hidden rounded bg-surface-raised">
          {result?.coverUrl && <CoverImage src={result.coverUrl} sizes="48px" className="object-cover" />}
        </div>
        <div className="min-w-0">
          <p className="font-medium text-foreground">{result ? result.title : "No match found"}</p>
          {result && <p className="text-sm text-muted-foreground">{resultMeta(result)}</p>}
          <p className="break-words text-sm text-muted-foreground">Your list: {describeRow(row)}</p>
          {outcome && <p className="text-sm text-success">{OUTCOME_LABELS[outcome]}</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      </div>
      {status !== "saved" && (
        <div className="flex shrink-0 gap-2">
          {status === "check" && result && (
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
            <Button size="sm" variant="ghost" disabled={isLocked} aria-label={`Skip ${row.title}`} onClick={onSkip}>
              Skip
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
