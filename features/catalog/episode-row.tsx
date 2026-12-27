import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useEditWindow } from "@/features/catalog/use-edit-window";
import { YourRating } from "@/features/catalog/your-rating";
import { formatDuration } from "@/lib/format-duration";
import { formatDay } from "@/lib/publication-facts";
import type { CatalogEntry, SeasonEpisode } from "@/types/media";

// Loaded late for the same reason as a season's.
const loadEditDialog = () => import("@/features/catalog/episode-edit-dialog");
const EpisodeEditDialog = dynamic(() => loadEditDialog().then((mod) => mod.EpisodeEditDialog), { ssr: false });

interface EpisodeRowProps {
  entry: CatalogEntry;
  seasonName: string;
  episode: SeasonEpisode;
  // The whole season, which the edit window moves through.
  episodes: SeasonEpisode[];
  onEdited: () => void;
}

/** One episode, which opens to its date, other titles and plot. */
export function EpisodeRow({ entry, seasonName, episode, episodes, onEdited }: EpisodeRowProps) {
  const [open, setOpen] = useState(false);
  const { isOpen: isEditing, open: startEditing, close: stopEditing, buttonRef: editButtonRef } = useEditWindow();
  const { number, name, runtimeMinutes, rating } = episode;
  const preloadEditing = () => void loadEditDialog();

  function finishEditing() {
    stopEditing();
    onEdited();
  }

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="focus-ring grid min-h-11 w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded px-2 py-2 text-left transition-colors hover:bg-surface-raised"
      >
        <span className="text-muted-foreground">{number}</span> <span className="break-words">{name}</span>{" "}
        <span className="flex items-center gap-3">
          <YourRating rating={rating} />{" "}
          {runtimeMinutes && <span className="text-xs text-muted-foreground">{formatDuration(runtimeMinutes)}</span>}
        </span>
      </button>
      {open && (
        <div className="flex flex-col items-start gap-1.5 pb-3 pl-11 pr-2">
          <EpisodeFacts episode={episode} />
          <Button
            ref={editButtonRef}
            variant="secondary"
            size="sm"
            className="mt-1"
            onPointerEnter={preloadEditing}
            onFocus={preloadEditing}
            onClick={startEditing}
          >
            Edit episode
          </Button>
        </div>
      )}
      {isEditing && (
        <EpisodeEditDialog
          entry={entry}
          seasonName={seasonName}
          episode={episode}
          episodes={episodes}
          onSaved={finishEditing}
          onClose={stopEditing}
        />
      )}
    </li>
  );
}

function EpisodeFacts({ episode: { airDate, originalTitle, englishTitle, overview } }: { episode: SeasonEpisode }) {
  const hasAired = airDate !== null && new Date(airDate) <= new Date();
  const facts = [
    airDate && `${hasAired ? "Aired" : "Airs"} ${formatDay(airDate)}`,
    originalTitle && `Original title: ${originalTitle}`,
    englishTitle && `English title: ${englishTitle}`,
  ].filter(Boolean);

  return (
    <>
      {facts.map((fact) => (
        <p key={fact} className="text-xs text-muted-foreground">
          {fact}
        </p>
      ))}
      <p className={overview ? "whitespace-pre-line leading-relaxed" : "text-muted-foreground"}>
        {overview ?? "No plot is listed yet."}
      </p>
    </>
  );
}
