// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryEditDialog } from "@/features/catalog/entry-edit-dialog";
import type { CatalogEntry } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();

function makeBook(fields: Partial<CatalogEntry> = {}, details: Partial<CatalogEntry["mediaItem"]> = {}): CatalogEntry {
  const entry = makeEntry("BOOK", { shortGenres: ["Classics"], ...fields });
  const known = { title: "The Metamorphosis", authors: ["Franz Kafka"], genres: ["Famille"], source: "OPENLIBRARY" as const };
  return { ...entry, mediaItem: { ...entry.mediaItem, ...known, ...details } };
}

function renderDialog(entry: CatalogEntry) {
  render(<EntryEditDialog entry={entry} onSaved={vi.fn()} onDeleted={vi.fn()} onClose={vi.fn()} />);
}

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const typeIn = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function addTo(label: string, value: string) {
  typeIn(label, value);
  fireEvent.keyDown(screen.getByLabelText(label), { key: "Enter" });
}

async function savedBody() {
  clickButton("Save");
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  return JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)) as Record<string, unknown>;
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => Response.json({ entry: makeBook() }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("the book Edit window", () => {
  it("has the book's tabs, with rating and notes under Personal", () => {
    renderDialog(makeBook());

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Main", "Details", "Personal", "Cover", "Plot"]);
    openTab("Personal");
    const personal = within(screen.getByRole("tabpanel", { name: "Personal" }));
    expect(personal.getByLabelText("Notes")).toBeInTheDocument();
  });

  it("keeps following the provider for whatever isn't changed", async () => {
    renderDialog(makeBook());

    const body = await savedBody();

    expect(body).toMatchObject({ subtitleOverride: null, authorsOverride: [], illustrators: [], genresOverride: [], subjectsOverride: [] });
    expect(body).not.toHaveProperty("copies");
  });

  it("saves people, genres and subjects, including one typed without Enter", async () => {
    renderDialog(makeBook());
    typeIn("Subtitle", " A Story ");
    addTo("Authors", " Ian Johnston ");
    addTo("Illustrators", "Peter Kuper");
    clickButton("Remove Classics");
    addTo("Genres", "Horror");
    typeIn("Subjects", "Insects");
    fireEvent.blur(screen.getByLabelText("Subjects"));

    expect(await savedBody()).toMatchObject({
      subtitleOverride: "A Story",
      authorsOverride: ["Franz Kafka", "Ian Johnston"],
      illustrators: ["Peter Kuper"],
      genresOverride: ["Horror"],
      subjectsOverride: ["Famille", "Insects"],
    });
  });

  it("goes back to the provider's authors", async () => {
    renderDialog({ ...makeBook({}, { authors: ["F. Kafka"] }), automaticDetails: { authors: ["Franz Kafka"] } });

    clickButton("Reset to “Franz Kafka”");

    expect(await savedBody()).toMatchObject({ authorsOverride: [] });
  });

  it("keeps edits to a copy made in two tabs", async () => {
    renderDialog(makeBook({ copies: [copy({ format: "Paperback" }), copy({ format: "Hardcover" })] }));
    openTab("Details");
    const details = within(screen.getByRole("tabpanel", { name: "Details" }));
    fireEvent.change(details.getAllByLabelText("Edition")[1]!, { target: { value: "Bantam classic ed." } });
    openTab("Main");
    const main = within(screen.getByRole("tabpanel", { name: "Main" }));
    fireEvent.change(main.getAllByLabelText("Pages")[1]!, { target: { value: "201" } });
    clickButton("Remove copy 1");

    expect((await savedBody()).copies).toMatchObject([{ format: "Hardcover", edition: "Bantam classic ed.", pageCount: 201 }]);
    expect(screen.getAllByLabelText("Edition")).toHaveLength(1);
  });

  it("offers the format wanted, and no copies or Personal tab, on the wishlist", () => {
    renderDialog(makeBook({ ownership: "WISHLIST", wantedFormat: "Hardcover" }));

    expect(screen.getByRole("combobox", { name: "Format you want" })).toHaveTextContent("Hardcover");
    expect(screen.queryByLabelText("ISBN")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Personal" })).not.toBeInTheDocument();
  });
});

describe("the book's Details tab", () => {
  it("saves a series", async () => {
    renderDialog(makeBook());
    openTab("Details");
    typeIn("Series", "The Dark Tower");

    expect(await savedBody()).toMatchObject({ seriesOverride: "The Dark Tower", seriesPosition: null });
  });

  it("shows the automatic category and keeps following it", async () => {
    renderDialog(makeBook({}, { bookKind: "FICTION" }));
    openTab("Details");

    expect(screen.getByRole("button", { name: "Fiction", pressed: true })).toBeInTheDocument();
    expect(await savedBody()).toMatchObject({ bookKindOverride: null });
  });

  it("saves a category for a book that isn't set", async () => {
    renderDialog(makeBook({}, { bookKind: null }));
    openTab("Details");

    clickButton("Non-fiction");

    expect(await savedBody()).toMatchObject({ bookKindOverride: "NONFICTION" });
  });

  it("goes back to the automatic category", async () => {
    renderDialog(makeBook({ bookKindOverride: "NONFICTION" }, { bookKind: "FICTION" }));
    openTab("Details");

    clickButton("Reset to automatic (Fiction)");

    expect(await savedBody()).toMatchObject({ bookKindOverride: null });
  });
});
