import { EpisodeRow } from "@/features/catalog/episode-row";
import { useApiData } from "@/features/catalog/use-api-data";
import type { CatalogEntry, SeasonEpisode } from "@/types/media";

interface SeasonEpisodesProps {
  entry: CatalogEntry;
  seasonId: number;
  seasonName: string;
}

/** One season's episodes, each opening to its date and plot. */
export function SeasonEpisodes({ entry, seasonId, seasonName }: SeasonEpisodesProps) {
  // A refreshed title may have new episodes.
  const state = useApiData<{ episodes: SeasonEpisode[] }>(`/api/catalog/${entry.id}/seasons/${seasonId}`, entry.mediaItem);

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
        <EpisodeRow
          key={episode.id}
          entry={entry}
          seasonName={seasonName}
          episode={episode}
          episodes={episodes}
          onEdited={state.reload}
        />
      ))}
    </ul>
  );
}
