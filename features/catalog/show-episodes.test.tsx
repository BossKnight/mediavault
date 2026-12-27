// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { CatalogEntry, SeasonEpisode, ShowSeason } from "@/types/media";

const season = (number: number, name = `Season ${number}`): ShowSeason => ({
  number,
  name,
  overview: null,
  airDate: "2003-03-31T00:00:00.000Z",
  episodeCount: 2,
});
const EPISODES: SeasonEpisode[] = [
  { number: 1, name: "Pilot", overview: "Paul builds a bike.", airDate: "2003-01-01T00:00:00.000Z", runtimeMinutes: 44 },
  { number: 2, name: "Reunion", overview: null, airDate: "2099-05-02T00:00:00.000Z", runtimeMinutes: null },
];

// What each address answers. One that's missing fails.
let answers: Record<string, unknown>;

function renderShow(fields: Partial<CatalogEntry> = {}) {
  const entry = makeEntry("TV", fields);
  const shown = { ...entry, mediaItem: { ...entry.mediaItem, overview: "The show's plot." } };
  render(<EntryOverview entry={shown} headingLevel="h1" actions={null} />);
}
const findSeason = (name: RegExp) => screen.findByRole("button", { name });

beforeEach(() => {
  answers = {
    "/api/catalog/entry-1/seasons": { seasons: [season(0, "Specials"), season(1), season(2)] },
    "/api/catalog/entry-1/seasons/1": { episodes: EPISODES },
    "/api/catalog/entry-1/credits": { credits: { cast: [], crew: [] } },
  };
  vi.stubGlobal("fetch", async (url: string) =>
    url in answers ? Response.json(answers[url]) : new Response(null, { status: 500 }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("a TV show's episodes", () => {
  it("take the place of the plot, below the outline", async () => {
    renderShow({ outline: "My outline." });

    const episodes = await screen.findByRole("region", { name: "Episodes" });
    const outline = screen.getByRole("region", { name: "Outline" });
    expect(outline.compareDocumentPosition(episodes)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByText("The show's plot.")).not.toBeInTheDocument();
  });

  it("mark the seasons owned", async () => {
    renderShow({ ownedSeasons: [1] });

    expect(await findSeason(/^Season 1 .*Owned$/)).toBeInTheDocument();
    expect(await findSeason(/^Season 2 .*episodes$/)).toBeInTheDocument();
    expect(screen.getByText("You own season 1")).toBeInTheDocument();
  });

  it("mark every season but the specials for a complete series", async () => {
    renderShow({ completeSeries: true });

    expect(await findSeason(/^Season 2 .*Owned$/)).toBeInTheDocument();
    expect(await findSeason(/^Specials .*episodes$/)).toBeInTheDocument();
  });

  it("open from a season to an episode's date and plot", async () => {
    renderShow();
    fireEvent.click(await findSeason(/^Season 1/));

    const list = within(await screen.findByRole("list", { name: "Season 1 episodes" }));
    fireEvent.click(list.getByRole("button", { name: /Pilot.*44 min/ }));
    expect(list.getByText("Aired Jan 1, 2003")).toBeInTheDocument();
    expect(list.getByText("Paul builds a bike.")).toBeInTheDocument();

    fireEvent.click(list.getByRole("button", { name: /Reunion/ }));
    expect(list.getByText("Airs May 2, 2099")).toBeInTheDocument();
    expect(list.getByText("No plot is listed yet.")).toBeInTheDocument();
  });

  it("say when a season's episodes can't be loaded", async () => {
    renderShow();
    fireEvent.click(await findSeason(/^Season 2/));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the episodes.");
  });

  it("leave the plot when none are known", async () => {
    answers["/api/catalog/entry-1/seasons"] = { seasons: [] };
    renderShow();

    expect(await screen.findByText("The show's plot.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Episodes" })).not.toBeInTheDocument();
  });

  it("leave the plot, and say so, when they can't be loaded", async () => {
    delete answers["/api/catalog/entry-1/seasons"];
    renderShow();

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the episodes.");
    expect(screen.getByText("The show's plot.")).toBeInTheDocument();
  });
});
