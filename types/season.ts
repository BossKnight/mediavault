/** A season as the user sees it, with their own corrections in place. */
export interface ShowSeason {
  id: number;
  // 0 holds the specials.
  number: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  posterUrl: string | null;
  // The user's own, 1 to 5.
  rating: number | null;
  episodeCount: number;
  // What TMDB says, for the parts the user corrected.
  automatic: Partial<Pick<ShowSeason, "number" | "name" | "overview" | "airDate" | "posterUrl">>;
}

/** An episode as the user sees it, on the same terms. */
export interface SeasonEpisode {
  id: number;
  number: number;
  name: string;
  overview: string | null;
  airDate: string | null;
  runtimeMinutes: number | null;
  rating: number | null;
  // Always typed by the user, because TMDB's answers have only one name.
  originalTitle: string | null;
  englishTitle: string | null;
  automatic: Partial<Pick<SeasonEpisode, "number" | "name" | "overview" | "airDate" | "runtimeMinutes">>;
}

/** Highest season or episode number. Some shows number their seasons by year. */
export const MAX_PART_NUMBER = 9_999;
