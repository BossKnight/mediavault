"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopiesEditor } from "@/features/catalog/copies-editor";
import { useComicCovers } from "@/features/catalog/use-comic-covers";
import { useReleasedVolumes } from "@/features/catalog/use-released-volumes";
import { useSeasonCount } from "@/features/catalog/use-season-count";
import type { CopyFields } from "@/lib/copies";
import type { CatalogEntry } from "@/types/media";

interface OwnedCopiesProps {
  mediaItem: CatalogEntry["mediaItem"];
  copies: CopyFields[];
  // An older entry whose seasons were put on its first copy as a guess.
  seasonsNeedReview: boolean;
  onChange: (copies: CopyFields[]) => void;
  // Games only; see CopiesEditor.
  hasPlatformMenu?: boolean;
}

/** The copies section of Item Detail. */
export function OwnedCopies({ mediaItem, copies, seasonsNeedReview, onChange, hasPlatformMenu }: OwnedCopiesProps) {
  const headingId = useId();
  const seasonCount = useSeasonCount(mediaItem);
  const releasedVolumes = useReleasedVolumes(mediaItem);
  const covers = useComicCovers(mediaItem);
  const [seasonsConfirmed, setSeasonsConfirmed] = useState(false);

  function confirmSeasons() {
    setSeasonsConfirmed(true);
    // Reports the copies unchanged, so saving stores them.
    onChange(copies);
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h3 id={headingId} className="text-sm font-medium text-surface-foreground">
        Copies you own
      </h3>
      {seasonsNeedReview && (
        <div className="flex flex-col items-start gap-3 rounded-lg border border-warning/40 bg-warning-muted p-4 text-sm text-warning-muted-foreground">
          <p role="status">
            {seasonsConfirmed
              ? "Save changes to keep these seasons."
              : "We don’t know which copy holds which seasons, so they’re all on the first one. Check them before you save any change to these copies."}
          </p>
          {!seasonsConfirmed && (
            <Button type="button" variant="secondary" size="sm" onClick={confirmSeasons}>
              They’re right
            </Button>
          )}
        </div>
      )}
      <CopiesEditor
        mediaType={mediaItem.mediaType}
        initialCopies={copies}
        hasPlatformMenu={hasPlatformMenu}
        printings={mediaItem.mediaType === "BOOK" ? (mediaItem.source === "MANUAL" ? "typed" : "looked-up") : undefined}
        seasonCount={seasonCount}
        releasedVolumes={releasedVolumes}
        covers={covers}
        onChange={onChange}
      />
    </section>
  );
}
