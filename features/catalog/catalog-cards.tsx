import { useState } from "react";
import Image from "next/image";
import { CoverFrame } from "@/features/catalog/cover-frame";
import { chunkEntries, useChunkReveal, type EntryChunk } from "@/features/catalog/use-entry-chunks";
import { formatReleaseDate } from "@/lib/publication-facts";
import { comicName, printingLines, releasedOn } from "@/lib/table-columns";
import { cn } from "@/lib/utils";
import { ownedVolumes } from "@/lib/volumes";
import { getDisplayTitle, type CatalogEntry } from "@/types/media";

const CARD_GRID = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:group-data-[pane]/vault:grid-cols-2 3xl:grid-cols-4 3xl:group-data-[pane]/vault:grid-cols-3";

// The cards a tall window shows first; see CoverTile's `priority` prop.
const PRIORITY_CARDS = 6;

interface CardProps {
  onSelect: (entry: CatalogEntry) => void;
  highlightedIds: ReadonlySet<string>;
  selectedId: string | null;
}

interface CatalogCardsProps extends CardProps {
  entries: CatalogEntry[];
}

/** Books, comics or manga as cards: a small cover with the main details beside it. */
export function CatalogCards({ entries, ...cardProps }: CatalogCardsProps) {
  return (
    <div className="flex flex-col gap-3">
      {chunkEntries(entries).map((chunk) => (
        <CardChunk key={chunk.start} chunk={chunk} {...cardProps} />
      ))}
    </div>
  );
}

function CardChunk({ chunk, highlightedIds, selectedId, onSelect }: CardProps & { chunk: EntryChunk }) {
  const { chunkRef, revealed } = useChunkReveal<HTMLDivElement>(chunk);

  return (
    <div ref={chunkRef} className={CARD_GRID}>
      {chunk.entries.map((entry, index) =>
        revealed ? (
          <EntryCard
            key={entry.id}
            entry={entry}
            onSelect={onSelect}
            priority={chunk.start + index < PRIORITY_CARDS}
            highlighted={highlightedIds.has(entry.id)}
            selected={entry.id === selectedId}
          />
        ) : (
          <div key={entry.id} data-entry-id={entry.id} className="h-[7.75rem] rounded-lg border border-border bg-surface" />
        ),
      )}
    </div>
  );
}

interface EntryCardProps {
  entry: CatalogEntry;
  onSelect: (entry: CatalogEntry) => void;
  priority: boolean;
  highlighted: boolean;
  selected: boolean;
}

function EntryCard({ entry, onSelect, priority, highlighted, selected }: EntryCardProps) {
  return (
    <button
      type="button"
      data-entry-id={entry.id}
      onClick={() => onSelect(entry)}
      aria-current={selected || undefined}
      className={cn(
        "focus-ring flex min-h-[7.75rem] items-start gap-3 rounded-lg border border-border bg-surface p-2.5 text-left text-sm transition-colors hover:border-muted-foreground",
        (selected || highlighted) && "border-accent bg-accent-muted ring-1 ring-accent",
      )}
    >
      <CoverFrame entry={entry} sizes="68px" artSize="small" priority={priority} className="w-[4.25rem] shrink-0 rounded" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 self-stretch text-muted-foreground">
        {entry.mediaItem.mediaType === "BOOK" ? <BookFacts entry={entry} /> : <PublicationCardFacts entry={entry} />}
      </span>
    </button>
  );
}

const NAME = "line-clamp-2 min-w-0 font-semibold text-surface-foreground";

function BookFacts({ entry }: { entry: CatalogEntry }) {
  const [printing, ...otherPrintings] = printingLines(entry);
  const published = [printing?.publisher, printing?.publicationDate?.slice(0, 4)].filter(Boolean).join(" · ");
  return (
    <>
      <span className={NAME}>{getDisplayTitle(entry)}</span>
      {entry.seriesNumber && <span className="text-xs text-surface-foreground">{entry.seriesNumber}</span>}
      {entry.mediaItem.author && <span className="truncate text-surface-foreground">{entry.mediaItem.author.name}</span>}
      <span className="mt-auto flex flex-col text-xs">
        {printing?.isbn && <span className="tabular-nums">ISBN {printing.isbn}</span>}
        {published && <span className="truncate">{published}</span>}
        {otherPrintings.length > 0 && (
          <span>
            +{otherPrintings.length} other {otherPrintings.length === 1 ? "printing" : "printings"}
          </span>
        )}
      </span>
    </>
  );
}

/** "Vol. 1–2 (2 of 15)". Leaves out a total that hasn't caught up with the volumes owned. */
function describeOwnedVolumes({ copies, mediaItem, volumeRuns }: CatalogEntry): string {
  const ownedCount = ownedVolumes(copies).length;
  const total = mediaItem.comic?.volumeCount ?? 0;
  return total >= ownedCount ? `Vol. ${volumeRuns} (${ownedCount} of ${total})` : `Vol. ${volumeRuns}`;
}

/** A comic or manga: its series, then the issue, or the volumes owned. */
function PublicationCardFacts({ entry }: { entry: CatalogEntry }) {
  const { comic, mediaType } = entry.mediaItem;
  const isManga = mediaType === "MANGA";
  const { series, issue } = isManga ? { series: getDisplayTitle(entry), issue: null } : comicName(entry);
  const isNumber = issue?.startsWith("#");
  const released = releasedOn(entry);
  return (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={NAME}>{series}</span>{" "}
        {isNumber && <span className="shrink-0 font-semibold text-accent">{issue}</span>}
      </span>
      {issue && !isNumber && <span className="line-clamp-2 text-surface-foreground">{issue}</span>}
      {isManga && entry.volumeRuns && <span className="text-surface-foreground">{describeOwnedVolumes(entry)}</span>}
      <span className="mt-auto flex flex-col items-start gap-1 text-xs">
        {released && <span>{formatReleaseDate(released)}</span>}
        {comic?.publisher && <PublisherMark name={comic.publisher} logoUrl={comic.publisherLogoUrl ?? null} />}
      </span>
    </>
  );
}

/** The publisher's logo, or its name when there's none to show. */
function PublisherMark({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!logoUrl || logoUrl === failedUrl) return <span className="max-w-full truncate">{name}</span>;
  return (
    // Logos are drawn for a white page, and are sometimes transparent.
    <Image
      src={logoUrl}
      alt={name}
      width={80}
      height={24}
      onError={() => setFailedUrl(logoUrl)}
      className="h-6 w-auto max-w-20 rounded bg-white object-contain"
    />
  );
}
