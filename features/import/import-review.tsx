import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { ChooseTitleDialog } from "@/features/import/choose-title-dialog";
import { ImportItemRow } from "@/features/import/import-item-row";
import { CollapsedSection, ReviewSection } from "@/features/import/review-section";
import type { ImportItem, ImportItemStatus, useImport } from "@/features/import/use-import";
import type { ImportRow } from "@/lib/import/parse-list";
import { describeSeasons } from "@/lib/seasons";
import { describeVolumes } from "@/lib/volumes";
import { MEDIA_TYPE_LABELS, platformName } from "@/types/media";

export const countOf = (count: number) => (count === 1 ? "1 title" : `${count} titles`);

/** The list's own words, to compare with the match: "“Alien” · Movie · 1979 · DVD". */
function describeRow({ title, mediaType, year, copies }: ImportRow): string {
  const details = copies.flatMap(({ format, edition, seasons, completeSeries, volumes }) => [
    format && platformName(format),
    edition,
    describeSeasons(seasons, completeSeries),
    describeVolumes(volumes),
  ]);
  return [`“${title}”`, MEDIA_TYPE_LABELS[mediaType], year, ...new Set(details)].filter(Boolean).join(" · ");
}

/** What the import is doing or needs, also announced to screen readers. */
function describeProgress(items: ImportItem[], isMatching: boolean, isSaving: boolean): string {
  const count = (status: ImportItemStatus) => items.filter((item) => item.status === status).length;
  if (isMatching) return `Finding titles: ${items.length - count("waiting")} of ${items.length}`;
  const saved = count("saved");
  if (isSaving) return `Adding titles: ${saved} of ${saved + count("ready")}`;
  const undecided = count("check") + count("missing");
  if (undecided > 0) return `${countOf(undecided)} ${undecided === 1 ? "needs" : "need"} a look`;
  if (saved > 0 && count("ready") === 0 && count("waiting") === 0) return `Done. ${countOf(saved)} in your vault.`;
  return `${countOf(count("ready"))} ready to add`;
}

interface ImportReviewProps {
  importer: ReturnType<typeof useImport>;
}

/** The matches found for a list, with the doubtful ones first. */
export function ImportReview({ importer }: ImportReviewProps) {
  const { items, activity, stopMessage } = importer;
  const [choosing, setChoosing] = useState<ImportItem | null>(null);
  const undecided = items.filter(({ status }) => status === "check" || status === "missing");
  const ready = items.filter(({ status }) => status === "ready");
  const failed = ready.filter(({ error }) => error);
  const saved = items.filter(({ status }) => status === "saved");
  const skipped = items.filter(({ status }) => status === "skipped");
  const isWaiting = items.some(({ status }) => status === "waiting");

  const rows = (shown: ImportItem[]) =>
    shown.map((item) => (
      <ImportItemRow
        key={item.row.line}
        item={item}
        source={`Your list: ${describeRow(item.row)}`}
        dismissLabel="Skip"
        isLocked={activity === "saving"}
        onConfirm={(result) => importer.choose(item.row.line, result)}
        onChange={() => setChoosing(item)}
        onDismiss={() => importer.skip(item.row.line)}
      />
    ));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="font-medium text-surface-foreground">
          {describeProgress(items, activity === "matching", activity === "saving")}
        </p>
        <div className="flex flex-wrap gap-2">
          {isWaiting && !activity && <Button onClick={() => void importer.continueMatching()}>Continue</Button>}
          {ready.length > 0 && (
            <Button
              state={activity === "saving" ? "loading" : "idle"}
              disabled={activity === "matching"}
              onClick={() => void importer.saveReady()}
            >
              Add {countOf(ready.length)}
            </Button>
          )}
          {!activity && (
            <Button variant="secondary" onClick={importer.reset}>
              {saved.length > 0 ? "Import another list" : "Start over"}
            </Button>
          )}
        </div>
      </div>

      {stopMessage && <ErrorMessage message={stopMessage} />}

      {undecided.length > 0 && <ReviewSection title="Check these">{rows(undecided)}</ReviewSection>}
      {failed.length > 0 && <ReviewSection title="Couldn't be added">{rows(failed)}</ReviewSection>}
      <CollapsedSection title="Ready to add" count={ready.length - failed.length}>
        {rows(ready.filter(({ error }) => !error))}
      </CollapsedSection>
      <CollapsedSection title="In your vault" count={saved.length}>
        {rows(saved)}
      </CollapsedSection>
      <CollapsedSection title="Skipped" count={skipped.length}>
        {rows(skipped)}
      </CollapsedSection>

      {choosing && (
        <ChooseTitleDialog
          item={choosing}
          description={`Your list says “${choosing.row.title}”.`}
          onClose={() => setChoosing(null)}
          onChoose={(result) => {
            importer.choose(choosing.row.line, result);
            setChoosing(null);
          }}
        />
      )}
    </div>
  );
}
