// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryEditDialog } from "@/features/catalog/entry-edit-dialog";
import type { CatalogEntry, ShownScreenDetails } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();

const DETAILS: ShownScreenDetails = {
  runtimeMinutes: 116,
  studios: ["Universal Pictures"],
  countries: ["United States of America"],
  language: "en",
  certification: "PG",
  originalTitle: null,
  tagline: "He was never in time.",
  backdropUrl: null,
  showStatus: null,
};

function makeTitle(
  mediaType: "MOVIE" | "TV",
  fields: Partial<CatalogEntry> = {},
  details: Partial<ShownScreenDetails> = {},
): CatalogEntry {
  const entry = makeEntry(mediaType, fields);
  const known = { releaseDate: "1985-07-03T00:00:00.000Z", genres: ["Comedy"], screen: { ...DETAILS, ...details } };
  return { ...entry, mediaItem: { ...entry.mediaItem, ...known } };
}

function renderDialog(entry: CatalogEntry) {
  render(<EntryEditDialog entry={entry} onSaved={vi.fn()} onDeleted={vi.fn()} onClose={vi.fn()} />);
}

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

function addTo(label: string, value: string) {
  typeIn(label, value);
  fireEvent.keyDown(screen.getByLabelText(label), { key: "Enter" });
}

async function savedBody() {
  fetchMock.mockClear();
  clickButton("Save");
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  return JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)) as Record<string, unknown>;
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({ entry: makeTitle("MOVIE"), result: { seasonCount: 5 } }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("the movie Edit window", () => {
  it("has the movie's tabs and no series status", () => {
    renderDialog(makeTitle("MOVIE"));

    expect(tabNames()).toEqual(["Movie", "Edition", "Personal", "Cover", "Plot"]);
    expect(screen.queryByRole("combobox", { name: "Series status" })).not.toBeInTheDocument();
  });

  it("keeps following the provider for whatever isn't changed", async () => {
    renderDialog(makeTitle("MOVIE"));

    const body = await savedBody();

    expect(body).toMatchObject({
      releaseDateOverride: null,
      runtimeOverride: null,
      ageRatingOverride: null,
      studiosOverride: [],
      countriesOverride: [],
      languageOverride: null,
      taglineOverride: null,
      genresOverride: [],
      englishTitle: null,
      outline: null,
    });
    expect(body).not.toHaveProperty("showStatusOverride");
    expect(body).not.toHaveProperty("copies");
  });

  it("saves what's typed across its tabs", async () => {
    renderDialog(makeTitle("MOVIE", { copies: [copy({ format: "DVD" })] }));
    typeIn("Release date", "1985-07-04");
    typeIn("Duration (min)", "0117 min");
    typeIn("Audience rating", "PG-13");
    typeIn("English title", " Back to the Future ");
    addTo("Studios", "Amblin");
    openTab("Edition");
    typeIn("Barcode", "025192018626");
    openTab("Plot");
    typeIn("Outline", "A teenager visits 1955.");

    expect(await savedBody()).toMatchObject({
      releaseDateOverride: "1985-07-04",
      runtimeOverride: 117,
      ageRatingOverride: "PG-13",
      englishTitle: "Back to the Future",
      studiosOverride: ["Universal Pictures", "Amblin"],
      outline: "A teenager visits 1955.",
      copies: [{ format: "DVD", barcode: "025192018626" }],
    });
  });

  it("goes back to the provider's value after a correction", async () => {
    renderDialog(makeTitle("MOVIE", { automaticScreen: { runtimeMinutes: 116 } }, { runtimeMinutes: 200 }));

    clickButton("Reset to “116”");

    expect(await savedBody()).toMatchObject({ runtimeOverride: null });
  });

  it("offers the format wanted, and no copies or Personal tab, on the wishlist", () => {
    renderDialog(makeTitle("MOVIE", { ownership: "WISHLIST", wantedFormat: "DVD" }));
    openTab("Edition");

    expect(tabNames()).toEqual(["Movie", "Edition", "Cover", "Plot"]);
    expect(screen.getByRole("button", { name: "DVD", pressed: true })).toBeInTheDocument();
    expect(screen.queryByLabelText("Barcode")).not.toBeInTheDocument();
  });

  it("shows a language that isn't on the list", () => {
    renderDialog(makeTitle("MOVIE", {}, { language: "eu" }));

    expect(screen.getByRole("combobox", { name: "Language" })).toHaveTextContent("Basque");
  });
});

describe("the show Edit window", () => {
  it("shows the series status, kept when it isn't changed", async () => {
    renderDialog(makeTitle("TV", {}, { showStatus: "Ended" }));

    expect(tabNames()[0]).toBe("Show");
    expect(screen.getByRole("combobox", { name: "Series status" })).toHaveTextContent("Ended");
    expect(await savedBody()).toMatchObject({ showStatusOverride: null });
  });

  it("records the seasons in a copy", async () => {
    renderDialog(makeTitle("TV", { copies: [copy({ format: "DVD", seasons: [1] })] }));
    openTab("Edition");
    const edition = within(screen.getByRole("tabpanel", { name: "Edition" }));

    fireEvent.click(await edition.findByRole("button", { name: "Season 2" }));

    expect((await savedBody()).copies).toMatchObject([{ format: "DVD", seasons: [1, 2] }]);
  });
});
