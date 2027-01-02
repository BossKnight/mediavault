// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { CatalogEntry, SeasonEpisode, ShowSeason } from "@/types/media";

const season = (number: number, name = `Season ${number}`): ShowSeason => ({
  id: 10 + number,
  number,
  name,
  overview: null,
  airDate: "2003-03-31T00:00:00.000Z",
  posterUrl: null,
  rating: null,
  episodeCount: 2,
  automatic: {},
});
const UNEDITED = { rating: null, originalTitle: null, englishTitle: null, automatic: {} };
const PILOT: SeasonEpisode = {
  ...UNEDITED,
  id: 100,
  number: 1,
  name: "Pilot",
  overview: "Paul builds a bike.",
  airDate: "2003-01-01T00:00:00.000Z",
  runtimeMinutes: 44,
};
const REUNION: SeasonEpisode = {
  ...UNEDITED,
  id: 101,
  number: 2,
  name: "Reunion",
  overview: null,
  airDate: "2099-05-02T00:00:00.000Z",
  runtimeMinutes: null,
};

// What each address answers. One that's missing fails.
let answers: Record<string, unknown>;
let saves: { url: string; body: unknown }[];

function renderShow(fields: Partial<CatalogEntry> = {}) {
  const entry = makeEntry("TV", fields);
  const shown = { ...entry, mediaItem: { ...entry.mediaItem, overview: "The show's plot." } };
  render(<EntryOverview entry={shown} headingLevel="h1" actions={null} />);
}
const findSeason = (name: RegExp) => screen.findByRole("button", { name });

beforeEach(() => {
  saves = [];
  answers = {
    "/api/catalog/entry-1/seasons": { seasons: [season(0, "Specials"), season(1), season(2)] },
    "/api/catalog/entry-1/seasons/11": { episodes: [PILOT, REUNION] },
    "/api/catalog/entry-1/credits": { credits: { cast: [], crew: [] } },
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "PUT") saves.push({ url, body: JSON.parse(String(init.body)) });
    return url in answers ? Response.json(answers[url]) : new Response(null, { status: 500 });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("a TV show's episodes", () => {
  it("load with Try again after a failure, which shows the plot meanwhile", async () => {
    const seasons = answers["/api/catalog/entry-1/seasons"];
    delete answers["/api/catalog/entry-1/seasons"];
    renderShow();
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByText("The show's plot.")).toBeInTheDocument();

    answers["/api/catalog/entry-1/seasons"] = seasons;
    fireEvent.click(retry);

    expect(await findSeason(/^Season 1/)).toBeInTheDocument();
  });

  it("of one season load with Try again", async () => {
    renderShow();
    fireEvent.click(await findSeason(/^Season 2/));
    const retry = await screen.findByRole("button", { name: "Try again" });

    answers["/api/catalog/entry-1/seasons/12"] = { episodes: [PILOT] };
    fireEvent.click(retry);

    expect(await screen.findByRole("button", { name: /Pilot/ })).toBeInTheDocument();
  });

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

const NO_EDIT = { rating: null, numberOverride: null, nameOverride: null, airDateOverride: null, overviewOverride: null };
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

describe("editing a season", () => {
  async function openSeasonEdit(fields: Partial<CatalogEntry> = {}) {
    renderShow({ ownership: "OWNED", titleOverride: "American Chopper", ...fields });
    fireEvent.click(await screen.findByRole("button", { name: "Edit Season 1" }));
    await screen.findByRole("dialog", { name: "Edit American Chopper, Season 1" });
  }

  it("saves a rating and only what was changed, then shows them", async () => {
    answers["/api/catalog/entry-1/seasons/11"] = {};
    await openSeasonEdit();
    typeIn("Name", "The First");
    openTab("Personal");
    fireEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
    answers["/api/catalog/entry-1/seasons"] = { seasons: [{ ...season(1, "The First"), rating: 4 }] };

    clickButton("Save");

    expect(await findSeason(/^The First .*You rated it 4 out of 5/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(saves).toEqual([
      {
        url: "/api/catalog/entry-1/seasons/11",
        body: { ...NO_EDIT, rating: 4, nameOverride: "The First", coverUrlOverride: null },
      },
    ]);
  });

  it("offers TMDB's version of what was corrected, and follows it again once reset", async () => {
    answers["/api/catalog/entry-1/seasons"] = { seasons: [{ ...season(1), automatic: { name: "Series One" } }] };
    answers["/api/catalog/entry-1/seasons/11"] = {};
    await openSeasonEdit();

    clickButton("Reset to “Series One”");
    clickButton("Save");

    await waitFor(() => expect(saves).toMatchObject([{ body: { nameOverride: null } }]));
  });

  it("asks before Next discards changes", async () => {
    const confirm = vi.fn().mockReturnValue(false);
    vi.stubGlobal("confirm", confirm);
    await openSeasonEdit();
    typeIn("Name", "Changed");

    clickButton("Next");
    expect(screen.getByRole("dialog", { name: "Edit American Chopper, Season 1" })).toBeInTheDocument();

    confirm.mockReturnValue(true);
    clickButton("Next");
    expect(screen.getByRole("dialog", { name: "Edit American Chopper, Season 2" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Season 2");
  });

  it("keeps the window open with what was typed when saving fails", async () => {
    delete answers["/api/catalog/entry-1/seasons/11"];
    await openSeasonEdit();
    typeIn("Name", "Changed");

    clickButton("Save");

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save your changes.");
    expect(screen.getByLabelText("Name")).toHaveValue("Changed");
  });

  it("has no rating for a show on the wishlist", async () => {
    await openSeasonEdit({ ownership: "WISHLIST" });

    expect(screen.queryByRole("tab", { name: "Personal" })).not.toBeInTheDocument();
  });
});

describe("editing an episode", () => {
  it("saves its titles, number and length", async () => {
    answers["/api/catalog/entry-1/episodes/100"] = {};
    renderShow({ ownership: "OWNED", titleOverride: "American Chopper" });
    fireEvent.click(await findSeason(/^Season 1/));
    fireEvent.click(await screen.findByRole("button", { name: /^1 Pilot/ }));
    clickButton("Edit episode");
    await screen.findByRole("dialog", { name: "Edit American Chopper, Season 1, Episode 1" });
    typeIn("Episode number", "03x");
    typeIn("Duration (minutes)", "50");
    typeIn("English title", "The Start");

    clickButton("Save");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Edit episode" })).toHaveFocus();
    expect(saves).toEqual([
      {
        url: "/api/catalog/entry-1/episodes/100",
        body: { ...NO_EDIT, numberOverride: 3, runtimeOverride: 50, originalTitle: null, englishTitle: "The Start" },
      },
    ]);
  });
});
