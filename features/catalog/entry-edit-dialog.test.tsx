// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EntryEditDialog, type EntrySiblings } from "@/features/catalog/entry-edit-dialog";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import type { CatalogEntry } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();

function makeGame(title: string, fields: Partial<CatalogEntry> = {}): CatalogEntry {
  const entry = makeEntry("GAME", { id: title, ...fields });
  return { ...entry, mediaItem: { ...entry.mediaItem, title, overview: `The plot of ${title}` } };
}

const halo = makeGame("Halo");
const mario = makeGame("Mario");
const zelda = makeGame("Zelda");

function renderDialog(entry: CatalogEntry, siblings?: EntrySiblings) {
  const handlers = { onSaved: vi.fn(), onDeleted: vi.fn(), onClose: vi.fn() };
  render(<EntryEditDialog entry={entry} siblings={siblings} {...handlers} />);
  return handlers;
}

const listOf = (...entries: CatalogEntry[]) => ({ entries, loadMore: vi.fn() });
const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function savedRequest() {
  clickButton("Save");
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const [url, init] = fetchMock.mock.calls[0]!;
  return { url, body: JSON.parse(String(init!.body)) as Record<string, unknown> };
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({ entry: halo }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("EntryEditDialog tabs", () => {
  it("opens on Main and moves between tabs with the arrow keys", () => {
    renderDialog(halo);
    const main = screen.getByRole("tab", { name: "Main", selected: true });
    expect(screen.getByRole("tabpanel", { name: "Main" })).toBeVisible();

    fireEvent.keyDown(main, { key: "ArrowLeft" });

    expect(screen.getByRole("tab", { name: "Description", selected: true })).toHaveFocus();
    expect(screen.getByRole("tabpanel", { name: "Description" })).toContainElement(screen.getByRole("textbox", { name: "Description" }));
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("The plot of Halo");
  });

  it("saves edits made in different tabs together", async () => {
    const { onSaved } = renderDialog(halo);
    typeIn("Series", "Halo");
    openTab("Personal");
    typeIn("Notes", "Great");
    fireEvent.click(screen.getByRole("radio", { name: "4 out of 5" }));
    openTab("Cover");
    typeIn("Cover image URL", "https://example.com/halo.jpg");

    const { url, body } = await savedRequest();

    expect(url).toBe("/api/catalog/Halo");
    expect(body).toMatchObject({
      seriesOverride: "Halo",
      reviewNotes: "Great",
      rating: 4,
      coverUrlOverride: "https://example.com/halo.jpg",
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(halo));
  });

  it("offers the platform wanted, and no Personal tab, for a wishlist game", () => {
    renderDialog(makeGame("Halo", { ownership: "WISHLIST", wantedFormat: "Xbox" }));

    expect(screen.getByRole("combobox", { name: "Platform you want" })).toHaveTextContent("Xbox");
    expect(screen.queryByRole("tab", { name: "Personal" })).not.toBeInTheDocument();
  });
});

describe("EntryEditDialog title", () => {
  it("keeps following the provider's title when it isn't changed", async () => {
    renderDialog(halo);
    expect(screen.getByLabelText("Title")).toHaveValue("Halo");

    expect((await savedRequest()).body).toMatchObject({ titleOverride: null });
  });

  it("saves a corrected title", async () => {
    renderDialog(halo);
    typeIn("Title", " Halo: Combat Evolved ");

    expect((await savedRequest()).body).toMatchObject({ titleOverride: "Halo: Combat Evolved" });
  });

  it("goes back to the provider's title", async () => {
    renderDialog(makeGame("Halo", { titleOverride: "Hallo" }));
    clickButton("Reset to “Halo”");

    expect((await savedRequest()).body).toMatchObject({ titleOverride: null });
  });
});

describe("EntryEditDialog details", () => {
  const known = {
    ...halo,
    mediaItem: { ...halo.mediaItem, releaseDate: "2001-11-15T00:00:00.000Z", creator: "Bungie", genres: ["Shooter", "Action"] },
  };

  it("keeps following the provider for whatever isn't changed", async () => {
    renderDialog(known);
    expect(screen.getByLabelText("Release date")).toHaveValue("2001-11-15");
    expect(screen.getByLabelText("Genres")).toHaveValue("Shooter, Action");

    expect((await savedRequest()).body).toMatchObject({
      releaseDateOverride: null,
      developerOverride: null,
      publisherOverride: null,
      ageRatingOverride: null,
      genresOverride: [],
      overviewOverride: null,
    });
  });

  it("saves corrections from both tabs", async () => {
    renderDialog(known);
    typeIn("Release date", "2002-03-14");
    typeIn("Publisher", " Microsoft ");
    typeIn("Genres", "Shooter, sci-fi, , Sci-Fi");
    openTab("Description");
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "A ring in space." } });

    expect((await savedRequest()).body).toMatchObject({
      releaseDateOverride: "2002-03-14",
      developerOverride: null,
      publisherOverride: "Microsoft",
      genresOverride: ["Shooter", "sci-fi"],
      overviewOverride: "A ring in space.",
    });
  });

  it("keeps the ESRB rating the user chose, with the automatic one to go back to", async () => {
    const rated = { ...known, mediaItem: { ...known.mediaItem, esrbRating: "T" }, automaticDetails: { esrbRating: "M" } };
    renderDialog(rated);
    expect(screen.getByRole("combobox", { name: "ESRB rating" })).toHaveTextContent("T");

    expect((await savedRequest()).body).toMatchObject({ ageRatingOverride: "T" });
  });

  it("goes back to the provider's details", async () => {
    renderDialog({ ...known, automaticDetails: { releaseDate: "2003-09-30T00:00:00.000Z", overview: "Original plot" } });
    clickButton("Reset to “Sep 30, 2003”");
    openTab("Description");
    clickButton("Reset to the original description");

    expect((await savedRequest()).body).toMatchObject({ releaseDateOverride: null, overviewOverride: null });
  });
});

describe("EntryEditDialog copies", () => {
  it("records a copy's barcode and completeness", async () => {
    renderDialog(makeGame("Halo", { copies: [copy({ format: "Xbox" })] }));
    typeIn("Barcode", "850024479340");
    clickButton("CIB");
    expect(screen.getByRole("checkbox", { name: "Box" })).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Manual" }));
    expect(screen.getByRole("button", { name: "CIB" })).toHaveAttribute("aria-pressed", "false");

    expect((await savedRequest()).body.copies).toMatchObject([
      { format: "Xbox", barcode: "850024479340", completeness: null, hasBox: true, hasManual: false },
    ]);
  });

  it("keeps the first copy when another is added", async () => {
    renderDialog(makeGame("Halo", { copies: [copy({ format: "Switch" })] }));
    expect(screen.getByRole("combobox", { name: "Platform" })).toHaveTextContent("Nintendo Switch");

    fireEvent.click(screen.getByRole("button", { name: "Add another copy" }));
    const second = within(screen.getByRole("group", { name: "Copy 2" }));
    fireEvent.change(second.getByLabelText(/Edition/), { target: { value: "Legendary" } });

    expect((await savedRequest()).body.copies).toMatchObject([{ format: "Switch" }, { edition: "Legendary" }]);
  });
});

describe("EntryEditDialog Previous and Next", () => {
  it("moves through the list, keeping the tab and the pressed button's focus", () => {
    const { onClose } = renderDialog(halo, listOf(halo, mario, zelda));
    expect(screen.getByRole("button", { name: "Previous" })).toHaveAttribute("aria-disabled", "true");
    openTab("Description");

    clickButton("Next");

    expect(screen.getByRole("dialog", { name: "Edit Mario" })).toBeInTheDocument();
    expect(screen.getByRole("tabpanel", { name: "Description" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("The plot of Mario");
    expect(screen.getByRole("button", { name: "Next" })).toHaveFocus();
    clickButton("Cancel");
    expect(onClose).toHaveBeenCalledExactlyOnceWith(mario);
  });

  it("asks before leaving unsaved edits", () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    const { onClose } = renderDialog(halo, listOf(halo, mario));
    typeIn("Title", "Halo 1");

    clickButton("Next");
    clickButton("Cancel");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("Title")).toHaveValue("Halo 1");
    expect(onClose).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    clickButton("Next");
    expect(screen.getByLabelText("Title")).toHaveValue("Mario");
  });

  it("shows the opened game as last saved when moving back to it", () => {
    const saved = makeGame("Halo", { titleOverride: "Halo 1" });
    renderDialog(saved, listOf(halo, mario));

    clickButton("Next");
    clickButton("Previous");

    expect(screen.getByLabelText("Title")).toHaveValue("Halo 1");
  });

  it("loads more of the list near the end of what's loaded", () => {
    const siblings = listOf(halo, mario, zelda);
    renderDialog(halo, siblings);
    expect(siblings.loadMore).not.toHaveBeenCalled();

    clickButton("Next");

    expect(siblings.loadMore).toHaveBeenCalledOnce();
  });

  it("is left out when the game wasn't opened from a list", () => {
    renderDialog(halo);

    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  });
});
