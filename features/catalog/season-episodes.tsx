import { useState } from "react";
import { useApiData } from "@/features/catalog/use-api-data";
import { formatDuration } from "@/lib/format-duration";
import { formatDay } from "@/lib/publication-facts";
import type { SeasonEpisode } from "@/types/media";

interface SeasonEpisodesProps {
  seasonName: string;
  url: string;
  // A changed one loads the episodes again.
  version: unknown;
}

/** One season's episodes, each opening to its date and plot. */
export function SeasonEpisodes({ seasonName, url, version }: SeasonEpisodesProps) {
  const state = useApiData<{ episodes: SeasonEpisode[] }>(url, version);

  if (state.status === "loading") return <p className="px-2 text-muted-foreground">Loading episodes...</p>;
  if (state.status === "error") {
    return (
      <p role="alert" className="px-2 text-danger">
        Couldn&apos;t load the episodes. Close and open the season to try again.
      </p>
    );
  }
  const { episodes } = state.data;
  if (episodes.length === 0) return <p className="px-2 text-muted-foreground">No episodes are listed yet.</p>;

  return (
    <ul aria-label={`${seasonName} episodes`} className="divide-y divide-border/50">
      {episodes.map((episode) => (
        <EpisodeRow key={episode.number} episode={episode} />
      ))}
    </ul>
  );
}

function EpisodeRow({ episode }: { episode: SeasonEpisode }) {
  const [open, setOpen] = useState(false);
  const { number, name, overview, airDate, runtimeMinutes } = episode;
  const hasAired = airDate !== null && new Date(airDate) <= new Date();

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="focus-ring grid min-h-11 w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded px-2 py-2 text-left transition-colors hover:bg-surface-raised"
      >
        <span className="text-muted-foreground">{number}</span>
        <span className="break-words">{name}</span>
        {runtimeMinutes && <span className="text-xs text-muted-foreground">{formatDuration(runtimeMinutes)}</span>}
      </button>
      {open && (
        <div className="flex flex-col gap-1.5 pb-3 pl-11 pr-2">
          {airDate && (
            <p className="text-xs text-muted-foreground">
              {hasAired ? "Aired" : "Airs"} {formatDay(airDate)}
            </p>
          )}
          <p className={overview ? "leading-relaxed" : "text-muted-foreground"}>{overview ?? "No plot is listed yet."}</p>
        </div>
      )}
    </li>
  );
}
