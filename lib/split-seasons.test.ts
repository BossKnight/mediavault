import { describe, expect, it } from "vitest";
import type { TmdbEpisodeOrder, TmdbSeason } from "@/lib/external-apis/types";
import { splitSeasons } from "@/lib/split-seasons";

const makeSeason = (id: number, number: number, episodeIds: number[]): TmdbSeason => ({
  id,
  season_number: number,
  name: number === 0 ? "Specials" : `Season ${number}`,
  episodes: episodeIds.map((episodeId, index) => ({
    id: episodeId,
    episode_number: index + 1,
    name: `Episode ${episodeId}`,
    air_date: `2024-01-${episodeId}`,
  })),
});
const makeOrder = (parts: Record<string, number[]>): TmdbEpisodeOrder => ({
  id: "order",
  type: 6,
  groups: Object.entries(parts).map(([name, ids]) => ({ name, episodes: ids.map((id, order) => ({ id, order })) })),
});
const summarize = (seasons: TmdbSeason[] | null) =>
  seasons?.map(({ id, season_number, episodes }) => [
    id,
    season_number,
    episodes?.map((episode) => `${episode.episode_number}:${episode.id}`).join(" "),
  ]);

const LONG_SEASON = [makeSeason(7, 1, [11, 12, 13, 14])];

describe("splitSeasons", () => {
  it("numbers each season's episodes from 1, and keeps the id of the season TMDB lists", () => {
    const split = splitSeasons("500", LONG_SEASON, makeOrder({ "Season 1": [11, 12], "Season 2": [13, 14] }), [2]);

    expect(summarize(split)).toEqual([
      [7, 1, "1:11 2:12"],
      [-500002, 2, "1:13 2:14"],
    ]);
    expect(split?.[1]?.air_date).toBe("2024-01-13");
  });

  it("follows the order's own positions, whatever way they arrive", () => {
    const order = makeOrder({ "Season 1": [11, 12], "Season 2": [14, 13] });
    order.groups?.[1]?.episodes?.reverse();

    expect(summarize(splitSeasons("500", LONG_SEASON, order, [2]))?.[1]).toEqual([-500002, 2, "1:14 2:13"]);
  });

  it("leaves specials the order doesn't mention among the specials", () => {
    const seasons = [makeSeason(6, 0, [21, 22, 23]), ...LONG_SEASON];

    const withPart = makeOrder({ Specials: [22], "Season 1": [11, 12], "Season 2": [13, 14] });
    expect(summarize(splitSeasons("500", seasons, withPart, [2]))?.[0]).toEqual([6, 0, "1:22 2:21 3:23"]);

    const withoutPart = makeOrder({ "Season 1": [11, 12], "Season 2": [13, 14] });
    expect(summarize(splitSeasons("500", seasons, withoutPart, [2]))?.[0]).toEqual([6, 0, "1:21 2:22 3:23"]);
  });

  it("puts new episodes the order doesn't have yet in the latest season", () => {
    const split = splitSeasons("500", LONG_SEASON, makeOrder({ "Season 1": [11, 12], "Season 2": [13] }), [2]);

    expect(summarize(split)?.[1]).toEqual([-500002, 2, "1:13 2:14"]);
  });

  it.each([
    ["it follows the story", { Mansion: [11, 12], "Season 2": [13, 14] }],
    ["it is a director's cut", { "Season 1 Director's Cut": [11, 12], "Season 2": [13, 14] }],
    ["it misses an episode in the middle", { "Season 1": [11], "Season 2": [13, 14] }],
    ["it lacks the season needed", { "Season 1": [11, 12], "Season 3": [13, 14] }],
    ["it is empty", {}],
  ])("refuses an order when %s", (_reason, parts) => {
    expect(splitSeasons("500", LONG_SEASON, makeOrder(parts), [2])).toBeNull();
  });
});
