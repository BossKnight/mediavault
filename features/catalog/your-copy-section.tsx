import type { ReactNode } from "react";
import { StarRating } from "@/components/ui/star-rating";
import { MissingVolumes } from "@/features/catalog/missing-volumes";
import { describeCopy } from "@/lib/describe-copy";
import { describeGameCopy } from "@/lib/game-copy";
import { ownedVolumes } from "@/lib/volumes";
import { languageName } from "@/lib/publication-facts";
import { formatPublicationDate } from "@/lib/publication-date";
import { bookKindLabel, getBookKind, type CatalogCopy, type CatalogEntry } from "@/types/media";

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
                  {copyDetails(copy).map((detail) => (
                    <span key={detail} className="block text-xs text-muted-foreground">
                      {detail}
                    </span>
                  ))}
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

/** A copy's printing, for a book, what a game's comes with, and its barcode. */
function copyDetails(copy: CatalogCopy): string[] {
  const { isbn, barcode, publisher, pageCount, publicationDate, country, language, translators = [] } = copy;
  const pages = pageCount && `${pageCount} ${pageCount === 1 ? "page" : "pages"}`;
  const printing = [publisher, pages, publicationDate && formatPublicationDate(publicationDate)];
  const origin = [language && languageName(language), country];
  return [
    printing.filter(Boolean).join(" · "),
    origin.filter(Boolean).join(" · "),
    translators.length > 0 ? `Translated by ${translators.join(", ")}` : "",
    describeGameCopy(copy),
    isbn ? `ISBN ${isbn}` : "",
    barcode && barcode !== isbn ? `Barcode ${barcode}` : "",
  ].filter(Boolean);
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 px-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-1 break-words text-surface-foreground">{children}</dd>
    </div>
  );
}
