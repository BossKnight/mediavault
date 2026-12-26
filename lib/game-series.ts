import { comparableTitle } from "@/lib/comparable-title";
import type { TitleSeries } from "@/lib/movie-series";

interface KnownGame {
  seriesName: string;
  originalReleaseDate?: Date;
}

// Games IGDB can't place, by RAWG id. It dates these Dragon Quests by their Western or
// phone releases, has no Final Fantasy VII from 2020 under that name, gives its Intergrade
// edition no series, calls the first Tetris a remake, and lists Captain Toad's own game with
// Super Mario's.
const KNOWN_GAMES: Record<string, KnownGame> = {
  "2571": { seriesName: "Dragon Quest", originalReleaseDate: new Date("1986-05-27") },
  "392157": { seriesName: "Dragon Quest", originalReleaseDate: new Date("1987-01-26") },
  "392156": { seriesName: "Dragon Quest", originalReleaseDate: new Date("1988-02-10") },
  // Dragon Quest III (1988)
  "54821": { seriesName: "Dragon Quest", originalReleaseDate: new Date("1988-02-10") },
  // Tetris (1984)
  "52623": { seriesName: "Tetris", originalReleaseDate: new Date("1984-06-06") },
  "23767": { seriesName: "Captain Toad" },
  // Pocket Monsters (Pokemon Green Version)
  "266184": { seriesName: "Pokémon" },
  "259801": { seriesName: "Final Fantasy (Remake)" },
  // Final Fantasy VII Remake Intergrade
  "586199": { seriesName: "Final Fantasy (Remake)" },
  // Resident Evil 3 (2020)
  "397477": { seriesName: "Resident Evil (Remake)" },
};

export function knownGame(item: { source?: string; externalId: string }): KnownGame | null {
  return (item.source === "RAWG" && KNOWN_GAMES[item.externalId]) || null;
}

// Lines that go right after another series, by the words their titles start with.
const SPIN_OFF_LINES: Record<string, string> = {
  "forza horizon": "Forza Motorsport",
  "dragon quest builders": "Dragon Quest",
  "dragon quest heroes": "Dragon Quest",
};

/** The main series a spin-off line follows, from the name of its series or one of its games. */
export function spinOffSeries(name: string): TitleSeries | null {
  const words = `${comparableTitle(name)} `;
  const line = Object.keys(SPIN_OFF_LINES).find((start) => words.startsWith(`${start} `));
  return line ? { name: SPIN_OFF_LINES[line]!, followsMainFilms: true } : null;
}

interface GameEntry {
  title: string;
  series: TitleSeries | null;
  // Whether nothing names a series for it, so its title stands in for one.
  isWithoutSeries: boolean;
}

/**
 * Puts games IGDB lists without a series, as it does many collections, with the
 * series on the list that their title starts with: "Resident Evil: Origins
 * Collection" goes with Resident Evil.
 */
export function joinSeriesByTitle<Entry extends GameEntry>(entries: Entry[]): Entry[] {
  const seriesByName = new Map<string, string>();
  for (const { series, isWithoutSeries } of entries) {
    if (series && !isWithoutSeries) seriesByName.set(comparableTitle(series.name), series.name);
  }
  const longestFirst = [...seriesByName].toSorted(([a], [b]) => b.length - a.length);

  return entries.map((entry) => {
    if (!entry.isWithoutSeries) return entry;
    const title = `${comparableTitle(entry.title)} `;
    const match = longestFirst.find(([name]) => name && title.startsWith(`${name} `));
    return match ? { ...entry, series: { name: match[1], followsMainFilms: false } } : entry;
  });
}
