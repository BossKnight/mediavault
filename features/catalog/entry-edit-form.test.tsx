// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EntryEditForm } from "@/features/catalog/entry-edit-form";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import type { BookKind, CatalogEntry } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();

const guessedShow = makeEntry("TV", {
  seasonsNeedReview: true,
  copies: [copy({ format: "DVD", seasons: [4, 5] }), copy({ format: "Blu-Ray" })],
});

function renderForm(entry: CatalogEntry) {
  const handlers = { onSaved: vi.fn(), onDeleted: vi.fn(), onCancel: vi.fn(), onUnsavedChange: vi.fn() };
  render(<EntryEditForm entry={entry} {...handlers} />);
  return handlers;
}

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

async function savedBody(): Promise<Record<string, unknown>> {
  clickButton("Save changes");
  const findSave = () => fetchMock.mock.calls.find(([, init]) => init?.body);
  await waitFor(() => expect(findSave()).toBeDefined());
  return JSON.parse(String(findSave()![1]!.body));
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({ entry: makeEntry("MOVIE") }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("EntryEditForm saving", () => {
  it("saves the edited fields, then reports the saved entry", async () => {
    const { onSaved } = renderForm(makeEntry("MOVIE"));
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "  Great  " } });

    const body = await savedBody();

    expect(fetchMock.mock.calls[0]![0]).toBe("/api/catalog/entry-1");
    expect(body).toMatchObject({ reviewNotes: "Great", ownership: "OWNED" });
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(makeEntry("MOVIE")));
  });

  it("changes the format wanted for a wishlist title", async () => {
    renderForm(makeEntry("MOVIE", { ownership: "WISHLIST", wantedFormat: "DVD" }));
    clickButton("4K UHD");

    const body = await savedBody();

    expect(body).toMatchObject({ ownership: "WISHLIST", wantedFormat: "4K UHD" });
  });

  it("stays open and shows the server's error when a save is rejected", async () => {
    const { onSaved } = renderForm(makeEntry("MOVIE"));
    fetchMock.mockResolvedValue(Response.json({ error: "Invalid cover URL" }, { status: 400 }));

    clickButton("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid cover URL");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("says to check the connection when the save can't be sent", async () => {
    renderForm(makeEntry("MOVIE"));
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    clickButton("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
  });
});

describe("EntryEditForm plot", () => {
  const book = makeEntry("BOOK");
  book.mediaItem.overview = "A leather-look edition.";
  const plotField = () => screen.getByLabelText("Plot");

  it("saves the user's own plot, on the wishlist too", async () => {
    renderForm({ ...book, ownership: "WISHLIST" });
    fireEvent.change(plotField(), { target: { value: " A count leaves home. " } });

    expect(await savedBody()).toMatchObject({ overviewOverride: "A count leaves home." });
  });

  it("keeps following the automatic plot when it isn't changed", async () => {
    renderForm(book);

    const body = await savedBody();

    expect(body.overviewOverride).toBeNull();
    expect(body).not.toHaveProperty("developerOverride");
  });

  it("goes back to the automatic plot", () => {
    const own = { ...book, mediaItem: { ...book.mediaItem, overview: "Mine." }, automaticDetails: { overview: "Theirs." } };
    renderForm(own);

    clickButton("Reset to the original plot");

    expect(plotField()).toHaveValue("Theirs.");
  });
});

describe("EntryEditForm unsaved changes", () => {
  it("reports an edit, and that it's gone when undone", () => {
    const { onUnsavedChange } = renderForm(makeEntry("MOVIE"));
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);

    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Great" } });
    expect(onUnsavedChange).toHaveBeenLastCalledWith(true);

    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "" } });
    expect(onUnsavedChange).toHaveBeenLastCalledWith(false);
  });
});

describe("EntryEditForm deleting", () => {
  it("deletes only after confirming", async () => {
    const { onDeleted } = renderForm(makeEntry("MOVIE"));

    clickButton("Remove");
    expect(fetchMock).not.toHaveBeenCalled();
    clickButton("Confirm");

    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith("/api/catalog/entry-1", { method: "DELETE" });
  });

  it("keeps the item when deleting fails", async () => {
    const { onDeleted } = renderForm(makeEntry("MOVIE"));
    fetchMock.mockResolvedValue(new Response("", { status: 500 }));

    clickButton("Remove");
    clickButton("Confirm");

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't remove this item.");
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe("EntryEditForm series", () => {
  const alien = makeEntry("MOVIE");
  alien.mediaItem.seriesName = "Alien";
  const openSeries = () => clickButton("Sorted in the wrong place? Fix it");

  it("keeps following the automatic series when it isn't changed", async () => {
    renderForm(alien);

    expect(await savedBody()).toMatchObject({ seriesOverride: null, seriesPosition: null });
  });

  it("offers a place only where one is already set", () => {
    renderForm(alien);
    openSeries();

    expect(screen.queryByLabelText("Place in the series")).not.toBeInTheDocument();
  });

  it("saves a different series and place", async () => {
    renderForm({ ...alien, seriesPosition: 3 });
    fireEvent.change(screen.getByLabelText("Series"), { target: { value: " Predator " } });
    fireEvent.change(screen.getByLabelText("Place in the series"), { target: { value: "2nd" } });

    expect(await savedBody()).toMatchObject({ seriesOverride: "Predator", seriesPosition: 2 });
  });

  it("takes the movie out of its series when the name is cleared", async () => {
    renderForm({ ...alien, seriesPosition: 3 });
    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "" } });

    expect(screen.getByLabelText("Place in the series")).toBeDisabled();
    expect(await savedBody()).toMatchObject({ seriesOverride: "", seriesPosition: null });
  });

  it("resets to the automatic series", async () => {
    renderForm({ ...alien, seriesOverride: "Predator" });
    clickButton("Reset to “Alien”");

    expect(await savedBody()).toMatchObject({ seriesOverride: null });
  });

  it("groups a book with its series, without the hint about remakes", async () => {
    renderForm(makeEntry("BOOK"));
    openSeries();
    expect(screen.queryByText(/Reboot/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "The Dark Tower" } });

    expect(await savedBody()).toMatchObject({ seriesOverride: "The Dark Tower", seriesPosition: null });
  });

  it("groups a show with its series, keeping a place already set", async () => {
    renderForm(makeEntry("TV", { seriesPosition: 2 }));
    expect(screen.queryByText(/Reboot/)).not.toBeInTheDocument();
    expect(screen.getByText(/Counts the shows on this list/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Release order")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Series"), { target: { value: "Star Trek" } });

    expect(await savedBody()).toMatchObject({ seriesOverride: "Star Trek", seriesPosition: 2 });
  });

  it("corrects a comic's series, naming the year that tells runs apart", async () => {
    const comic = makeEntry("COMIC");
    renderForm({ ...comic, mediaItem: { ...comic.mediaItem, seriesName: "Batman (1940)" } });
    clickButton("Sorted in the wrong place? Fix it");
    expect(screen.getByText(/Add the start year/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Series" }), { target: { value: "Batman (2016)" } });

    expect(await savedBody()).toMatchObject({ seriesOverride: "Batman (2016)", seriesPosition: null });
  });

  it("isn't offered for manga, where each entry is a whole series", () => {
    renderForm(makeEntry("MANGA"));
    openSeries();

    expect(screen.queryByLabelText("Series")).not.toBeInTheDocument();
  });
});

describe("EntryEditForm sort title", () => {
  const lane = makeEntry("MOVIE", { sortTitle: "Cloverfield 2" });
  const answerWith = (neighbors: Response) =>
    fetchMock.mockImplementation(async (url) =>
      String(url).includes("/neighbors") ? neighbors : Response.json({ entry: lane }),
    );

  it("saves what was typed, for manga too", async () => {
    renderForm(makeEntry("MANGA"));
    clickButton("Sorted in the wrong place? Fix it");
    fireEvent.change(screen.getByLabelText("Sort title"), { target: { value: " Cloverfield 2 " } });

    expect(await savedBody()).toMatchObject({ sortTitle: "Cloverfield 2" });
  });

  it("goes back to automatic when it is cleared", async () => {
    renderForm(lane);
    fireEvent.change(screen.getByLabelText("Sort title"), { target: { value: "" } });

    expect(await savedBody()).toMatchObject({ sortTitle: null });
  });

  it.each([
    [{ previous: "Cloverfield", next: "Clue" }, "Goes after Cloverfield and before Clue."],
    [{ previous: null, next: "Clue" }, "Goes first, before Clue."],
    [{ previous: "Cloverfield", next: null }, "Goes last, after Cloverfield."],
    [{ previous: null, next: null }, "Nothing else is in this section yet."],
  ])("says where it lands between %j", async (neighbors, message) => {
    answerWith(Response.json({ neighbors }));

    renderForm(lane);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(message));
  });

  it("can still be saved when its place can't be checked", async () => {
    answerWith(Response.json({ error: "Broken" }, { status: 500 }));

    renderForm(lane);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("You can still save it."));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });
});

describe("EntryEditForm book kind", () => {
  const makeBook = (bookKind: BookKind | null, bookKindOverride: BookKind | null = null) => {
    const book = makeEntry("BOOK", { bookKindOverride });
    return { ...book, mediaItem: { ...book.mediaItem, bookKind } };
  };

  it("shows the automatic kind and keeps following it", async () => {
    renderForm(makeBook("FICTION"));

    expect(screen.getByRole("button", { name: "Fiction", pressed: true })).toBeInTheDocument();
    expect(await savedBody()).toMatchObject({ bookKindOverride: null });
  });

  it("saves a choice for a book that isn't set", async () => {
    renderForm(makeBook(null));
    expect(screen.getByText(/^Not set/)).toBeInTheDocument();

    clickButton("Non-fiction");

    expect(await savedBody()).toMatchObject({ bookKindOverride: "NONFICTION" });
  });

  it("goes back to the automatic kind", async () => {
    renderForm(makeBook("FICTION", "NONFICTION"));

    clickButton("Reset to automatic (Fiction)");

    expect(screen.getByRole("button", { name: "Fiction", pressed: true })).toBeInTheDocument();
    expect(await savedBody()).toMatchObject({ bookKindOverride: null });
  });

  it("is offered for books only", () => {
    renderForm(makeEntry("MOVIE"));

    expect(screen.queryByRole("group", { name: "Category" })).not.toBeInTheDocument();
  });
});

describe("EntryEditForm copies", () => {
  it("edits one copy's edition and leaves the others alone", async () => {
    renderForm(makeEntry("MOVIE", { copies: [copy({ format: "DVD" }), copy({ format: "4K UHD" })] }));
    const second = within(screen.getByRole("group", { name: "Copy 2" }));
    fireEvent.change(second.getByLabelText(/Edition/), { target: { value: "Steelbook" } });

    const body = await savedBody();

    expect(body.copies).toMatchObject([
      { format: "DVD", edition: null },
      { format: "4K UHD", edition: "Steelbook" },
    ]);
  });

  it("removes a copy and keeps focus in the editor", async () => {
    renderForm(makeEntry("MOVIE", { copies: [copy({ format: "DVD" }), copy({ format: "4K UHD" })] }));

    clickButton("Remove copy 1");

    expect(screen.getByRole("button", { name: "Add another copy" })).toHaveFocus();
    expect((await savedBody()).copies).toMatchObject([{ format: "4K UHD" }]);
  });

  it("keeps copy edits when switching to the wishlist and back", async () => {
    renderForm(makeEntry("MOVIE", { copies: [copy({ format: "DVD" })] }));
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));

    clickButton("Wishlist");
    clickButton("Owned");

    expect(screen.getByRole("button", { name: "Blu-Ray", pressed: true })).toBeInTheDocument();
  });
});

describe("EntryEditForm guessed seasons", () => {
  it("doesn't save the guess when only other fields change", async () => {
    renderForm(guessedShow);
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Rewatch" } });

    expect(screen.getByText(/don’t know which copy holds which seasons/)).toBeInTheDocument();
    expect(await savedBody()).not.toHaveProperty("copies");
  });

  it("saves the seasons once they're confirmed", async () => {
    renderForm(guessedShow);

    clickButton("They’re right");

    expect((await savedBody()).copies).toMatchObject([{ format: "DVD", seasons: [4, 5] }, { format: "Blu-Ray" }]);
  });

  it("saves corrected seasons", async () => {
    renderForm(guessedShow);
    const [dvdSeason5, bluRaySeason5] = await screen.findAllByRole("button", { name: "Season 5" });

    fireEvent.click(dvdSeason5!);
    fireEvent.click(bluRaySeason5!);

    expect((await savedBody()).copies).toMatchObject([{ seasons: [4] }, { seasons: [5] }]);
  });
});

describe("EntryEditForm seasons", () => {
  it("looks up the show and offers its seasons", async () => {
    fetchMock.mockImplementation(async () => Response.json({ result: { seasonCount: 3 } }));

    renderForm(makeEntry("TV"));

    expect(await screen.findAllByRole("button", { name: /^Season \d+$/ })).toHaveLength(3);
    expect(String(fetchMock.mock.calls[0]![0])).toBe("/api/search/details?source=TMDB&type=tv&id=1");
  });
});
