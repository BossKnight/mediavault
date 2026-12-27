import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { ChooseTitleDialog } from "@/features/import/choose-title-dialog";
import { ImportItemRow } from "@/features/import/import-item-row";
import { countOf } from "@/features/import/import-review";
import { CollapsedSection, ReviewSection } from "@/features/import/review-section";
import { type ScanItem, describeOwnedTitle, needsVolume } from "@/features/scan/scan-item";
import type { useScans } from "@/features/scan/use-scans";
import { VolumeForm } from "@/features/scan/volume-form";
import { WaitingScans } from "@/features/scan/waiting-scans";
import { MEDIA_TYPE_LABELS, platformName } from "@/types/media";

function describeScan({ scan, row }: ScanItem): string {
  const formats = row.copies.map(({ format }) => format && platformName(format));
  return ["Barcode " + scan.code, scan.productName, MEDIA_TYPE_LABELS[scan.mediaType], ...formats]
    .filter(Boolean)
    .join(" · ");
}

/** What's left to do, also announced to screen readers. */
function describeProgress(waiting: number, undecided: number, ready: number): string {
  const parts = [
    waiting > 0 && `${waiting} waiting to be looked up`,
    undecided > 0 && `${undecided} to check`,
    ready > 0 && `${ready} ready to add`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "All done";
}

interface ScanReviewProps {
  scans: ReturnType<typeof useScans>;
}

/** The saved scans with the titles found for them, the doubtful ones first. */
export function ScanReview({ scans }: ScanReviewProps) {
  const { items, isAdding, addError, notices, stopMessage } = scans;
  const [choosing, setChoosing] = useState<ScanItem | null>(null);
  const waiting = items.filter(({ status }) => status === "waiting");
  const undecided = items.filter(({ status }) => status === "check" || status === "missing");
  const ready = items.filter(({ status }) => status === "ready");
  const saved = items.filter(({ status }) => status === "saved");
  const lookupError = stopMessage ?? waiting.find(({ error }) => error)?.error;

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing scanned yet. Your barcodes will be listed here.</p>;
  }

  const rows = (shown: ScanItem[]) =>
    shown.map((item) => (
      <ImportItemRow
        key={item.scan.id}
        item={item}
        source={describeScan(item)}
        note={item.status === "saved" ? null : describeOwnedTitle(item)}
        dismissLabel="Remove"
        isLocked={isAdding}
        onConfirm={(result) => scans.choose(item.scan.id, result)}
        question={
          item.result && needsVolume(item) ? (
            <VolumeForm
              title={item.result.title}
              isLocked={isAdding}
              onSubmit={(volumes) => item.result && scans.choose(item.scan.id, item.result, volumes)}
            />
          ) : null
        }
        onChange={() => setChoosing(item)}
        onDismiss={() => void scans.remove(item.scan.id)}
      />
    ));

  return (
    <section aria-label="Scanned barcodes" className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="font-medium text-foreground">
          {describeProgress(waiting.length, undecided.length, ready.length)}
        </p>
        {ready.length > 0 && (
          <Button state={isAdding ? "loading" : "idle"} onClick={() => void scans.addReady()}>
            Add {countOf(ready.length)}
          </Button>
        )}
      </div>

      {notices.map((notice) => (
        <p key={notice} role="status" className="rounded-card border border-border bg-surface p-4 text-sm text-surface-foreground">
          {notice}
        </p>
      ))}
      {addError && <ErrorMessage message={addError} />}
      {lookupError && (
        <ErrorMessage message={lookupError}>
          <Button variant="secondary" size="sm" onClick={scans.retryLookups}>
            Try again
          </Button>
        </ErrorMessage>
      )}

      {undecided.length > 0 && <ReviewSection title="Check these">{rows(undecided)}</ReviewSection>}
      {ready.length > 0 && <ReviewSection title="Ready to add">{rows(ready)}</ReviewSection>}
      <WaitingScans items={waiting} onRemove={(id) => void scans.remove(id)} />
      <CollapsedSection title="In your vault" count={saved.length}>
        {rows(saved)}
      </CollapsedSection>

      {choosing && (
        <ChooseTitleDialog
          item={choosing}
          description={describeScan(choosing)}
          onClose={() => setChoosing(null)}
          onChoose={(result) => {
            scans.choose(choosing.scan.id, result);
            setChoosing(null);
          }}
        />
      )}
    </section>
  );
}
