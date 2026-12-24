// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ItemDetailModal } from "@/features/catalog/item-detail-modal";
import type { CatalogCopy, CatalogEntry, MediaType } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();

const copy = (fields: Partial<CatalogCopy>): CatalogCopy => ({
  id: null,
  format: null,
  edition: null,
  seasons: [],
  completeSeries: false,
  ...fields,
});

function makeEntry(mediaType: MediaType, fields: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    id: "entry-1",
    status: "PLAN_TO_WATCH",
    ownership: "OWNED",
    rating: null,
    reviewNotes: null,
    ownedSeasons: [],
    completeSeries: false,
    copies: [],
    seasonsNeedReview: false,
    platforms: [],
    hoursPlayed: null,
    startedAt: null,
    completedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    titleOverride: null,
    coverUrlOverride: null,
    mediaItem: {
      id: "media-1",
      source: "TMDB",
      externalId: "1",
      mediaType,
      title: "Example",
      releaseDate: null,
      coverUrl: null,
      overview: null,
      genres: [],
      creator: null,
      isbn: null,
      imdbId: null,
      imdbRating: null,
      imdbVotes: null,
      comic: null,
      keyReasons: [],
    },
    ...fields,
  };
}

const guessedShow = makeEntry("TV", {
  seasonsNeedReview: true,
  copies: [copy({ format: "DVD", seasons: [4, 5] }), copy({ format: "Blu-Ray" })],
});

function renderDetail(entry: CatalogEntry) {
  const handlers = { onClose: vi.fn(), onUpdated: vi.fn(), onDeleted: vi.fn() };
  render(<ItemDetailModal entry={entry} {...handlers} />);
  return handlers;
}

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

async function savedBody(): Promise<Record<string, unknown>> {
  clickButton("Save changes");
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  return JSON.parse(String(fetchMock.mock.calls[0]![1]!.body));
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({ entry: makeEntry("MOVIE") }));
  // The cast and crew load on their own, apart from the requests under test.
  vi.stubGlobal("fetch", (...request: Parameters<typeof fetch>) =>
    String(request[0]).endsWith("/credits")
      ? Promise.resolve(Response.json({ credits: { cast: [], crew: [] } }))
      : fetchMock(...request),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("ItemDetailModal saving", () => {
  it("saves the edited fields, then reports the entry and closes", async () => {
    const { onUpdated, onClose } = renderDetail(makeEntry("MOVIE"));
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "  Great  " } });

    const body = await savedBody();

    expect(fetchMock.mock.calls[0]![0]).toBe("/api/catalog/entry-1");
    expect(body).toMatchObject({ reviewNotes: "Great", ownership: "OWNED" });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onUpdated).toHaveBeenCalledWith(makeEntry("MOVIE"));
  });

  it("stays open and shows the server's error when a save is rejected", async () => {
    const { onUpdated, onClose } = renderDetail(makeEntry("MOVIE"));
    fetchMock.mockResolvedValue(Response.json({ error: "Invalid cover URL" }, { status: 400 }));

    clickButton("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid cover URL");
    expect(onUpdated).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says to check the connection when the save can't be sent", async () => {
    renderDetail(makeEntry("MOVIE"));
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    clickButton("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
  });
});

describe("ItemDetailModal deleting", () => {
  it("deletes only after confirming", async () => {
    const { onDeleted, onClose } = renderDetail(makeEntry("MOVIE"));

    clickButton("Remove");
    expect(fetchMock).not.toHaveBeenCalled();
    clickButton("Confirm");

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith("/api/catalog/entry-1", { method: "DELETE" });
    expect(onDeleted).toHaveBeenCalledWith("entry-1");
  });

  it("keeps the item when deleting fails", async () => {
    const { onDeleted } = renderDetail(makeEntry("MOVIE"));
    fetchMock.mockResolvedValue(new Response("", { status: 500 }));

    clickButton("Remove");
    clickButton("Confirm");

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't remove this item.");
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe("ItemDetailModal copies", () => {
  it("edits one copy's edition and leaves the others alone", async () => {
    renderDetail(makeEntry("MOVIE", { copies: [copy({ format: "DVD" }), copy({ format: "4K UHD" })] }));
    const second = within(screen.getByRole("group", { name: "Copy 2" }));
    fireEvent.change(second.getByLabelText(/Edition/), { target: { value: "Steelbook" } });

    const body = await savedBody();

    expect(body.copies).toMatchObject([
      { format: "DVD", edition: null },
      { format: "4K UHD", edition: "Steelbook" },
    ]);
  });

  it("removes a copy and keeps focus in the editor", async () => {
    renderDetail(makeEntry("MOVIE", { copies: [copy({ format: "DVD" }), copy({ format: "4K UHD" })] }));

    clickButton("Remove copy 1");

    expect(screen.getByRole("button", { name: "Add another copy" })).toHaveFocus();
    expect((await savedBody()).copies).toMatchObject([{ format: "4K UHD" }]);
  });

  it("keeps copy edits when switching to the wishlist and back", async () => {
    renderDetail(makeEntry("MOVIE", { copies: [copy({ format: "DVD" })] }));
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));

    clickButton("Wishlist");
    clickButton("Owned");

    expect(screen.getByRole("button", { name: "Blu-Ray", pressed: true })).toBeInTheDocument();
  });

  it("takes a game platform outside the common ones", async () => {
    renderDetail(makeEntry("GAME", { copies: [copy({ format: "PS5" })] }));
    fireEvent.change(screen.getByLabelText("Other platform"), { target: { value: "Atari Lynx" } });

    expect(screen.queryByRole("button", { name: "PS5", pressed: true })).not.toBeInTheDocument();
    expect((await savedBody()).copies).toMatchObject([{ format: "Atari Lynx" }]);
  });
});

describe("ItemDetailModal guessed seasons", () => {
  it("doesn't save the guess when only other fields change", async () => {
    renderDetail(guessedShow);
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Rewatch" } });

    expect(screen.getByText(/don’t know which copy holds which seasons/)).toBeInTheDocument();
    expect(await savedBody()).not.toHaveProperty("copies");
  });

  it("saves the seasons once they're confirmed", async () => {
    renderDetail(guessedShow);

    clickButton("They’re right");

    expect((await savedBody()).copies).toMatchObject([{ format: "DVD", seasons: [4, 5] }, { format: "Blu-Ray" }]);
  });

  it("saves corrected seasons", async () => {
    renderDetail(guessedShow);
    const [dvdSeasons, bluRaySeasons] = screen.getAllByLabelText("Season numbers");
    fireEvent.change(dvdSeasons!, { target: { value: "4" } });
    fireEvent.change(bluRaySeasons!, { target: { value: "5" } });

    expect((await savedBody()).copies).toMatchObject([{ seasons: [4] }, { seasons: [5] }]);
  });
});
