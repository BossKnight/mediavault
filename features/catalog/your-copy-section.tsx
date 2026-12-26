import type { ReactNode } from "react";
import { StarRating } from "@/components/ui/star-rating";
import { MissingVolumes } from "@/features/catalog/missing-volumes";
import { describeCopy } from "@/lib/describe-copy";
import { ownedVolumes } from "@/lib/volumes";
import { bookKindLabel, getBookKind, type CatalogEntry } from "@/types/media";

interface YourCopySectionProps {
  entry: CatalogEntry;
  // Manga only. `undefined` while looking, `null` when they aren't known.
  releasedVolumes?: number[] | null;
}

/** What the user recorded about an item they own: rating, copies and notes. */
export function YourCopySection({ entry, releasedVolumes }: YourCopySectionProps) {
  return (
    <section aria-label="In your vault" className="flex flex-col gap-3 text-sm">
      <h3 className="font-medium text-surface-foreground">In your vault</h3>
      <dl className="flex flex-col divide-y divide-border rounded-lg border border-border">
        <Fact label="Your rating">
          {entry.rating === null ? "Not rated" : <StarRating value={entry.rating} readOnly />}
        </Fact>
        {entry.mediaItem.mediaType === "BOOK" && (
          <Fact label="Category">{bookKindLabel(getBookKind(entry))}</Fact>
        )}
        <Fact label={entry.copies.length > 1 ? "Copies" : "Copy"}>
          {entry.copies.length === 0
            ? "No details yet"
            : entry.copies.map((copy, index) => (
                <span key={index}>
                  {describeCopy(copy)}
                  {copy.barcode && <span className="block text-xs text-muted-foreground">Barcode {copy.barcode}</span>}
                </span>
              ))}
          {entry.seasonsNeedReview && (
            <span className="text-xs text-muted-foreground">
              Edit to confirm which copy holds which seasons.
            </span>
          )}
        </Fact>
        {entry.mediaItem.mediaType === "MANGA" && (
          <Fact label="Missing">
            <MissingVolumes released={releasedVolumes} owned={ownedVolumes(entry.copies)} />
          </Fact>
        )}
        {entry.reviewNotes && (
          <Fact label="Notes">
            <span className="whitespace-pre-line">{entry.reviewNotes}</span>
          </Fact>
        )}
      </dl>
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1 break-words text-surface-foreground">{children}</dd>
    </div>
  );
}
