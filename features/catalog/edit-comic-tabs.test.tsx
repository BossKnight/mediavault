// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryEditDialog } from "@/features/catalog/entry-edit-dialog";
import type { CatalogEntry } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();
let creditsStatus: number;

const issue = {
  seriesName: "Avengers",
  seriesStartYear: 2016,
  issueNumber: "8",
  publisher: "Marvel Comics",
  coverDate: "2017-08-01T00:00:00.000Z",
  characters: ["Doctor Doom", "Thor"],
  language: "en",
};

function makeComic(fields: Partial<CatalogEntry> = {}, details: Partial<CatalogEntry["mediaItem"]> = {}): CatalogEntry {
  const entry = makeEntry("COMIC", { shortGenres: ["Superheroes"], creatorsOverride: {}, seriesGroup: null, ...fields });
  const known = { title: "Avengers #8", seriesName: "Avengers (2016)", releaseDate: "2017-06-07T00:00:00.000Z", comic: issue };
  return { ...entry, mediaItem: { ...entry.mediaItem, ...known, ...details } };
}

async function renderDialog(entry: CatalogEntry) {
  render(<EntryEditDialog entry={entry} onSaved={vi.fn()} onDeleted={vi.fn()} onClose={vi.fn()} />);
  await waitFor(() => expect(screen.queryByText("Loading creators...")).not.toBeInTheDocument());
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
  const findSave = () => fetchMock.mock.calls.find(([, init]) => init?.method === "PUT");
  await waitFor(() => expect(findSave()).toBeDefined());
  return JSON.parse(String(findSave()![1]!.body)) as Record<string, unknown>;
}

beforeEach(() => {
  creditsStatus = 200;
  fetchMock.mockReset().mockImplementation(async (url) =>
    String(url).endsWith("/credits")
      ? Response.json({ credits: { cast: [], crew: [{ name: "Phil Noto", role: "Artist, Colorist" }] } }, { status: creditsStatus })
      : Response.json({ entry: makeComic(), result: { volumes: [1, 2, 3] } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => vi.unstubAllGlobals());

describe("the comic Edit window", () => {
  it("has the tabs of a book, filled in with what's known", async () => {
    await renderDialog(makeComic());

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Main", "Details", "Personal", "Cover", "Plot"]);
    expect(screen.getByLabelText("Issue no.")).toHaveValue("8");
    expect(screen.getByLabelText("Cover date")).toHaveValue("Aug 2017");
    expect(screen.getByLabelText("Publisher")).toHaveValue("Marvel Comics");
    expect(screen.queryByText(/value|grade/i)).not.toBeInTheDocument();
  });

  it("keeps following the provider for whatever isn't changed", async () => {
    await renderDialog(makeComic());

    const body = await savedBody();

    expect(body).toMatchObject({
      titleOverride: null,
      storyTitleOverride: null,
      issueNumberOverride: null,
      coverDateOverride: null,
      releaseDateOverride: null,
      publisherOverride: null,
      imprintOverride: null,
      charactersOverride: [],
      creatorsOverride: {},
      genresOverride: [],
      seriesGroup: null,
    });
    expect(body).not.toHaveProperty("copies");
  });

  it("saves what's typed on Main and on the copy", async () => {
    await renderDialog(makeComic({ copies: [copy({ format: "Single issue" })] }));
    typeIn("Title", " Doom ");
    typeIn("Issue no.", "9");
    typeIn("Cover date", "Sep 2017");
    typeIn("Imprint", "Marvel Knights");
    typeIn("Series group", "Avengers books");
    typeIn("Variant", "B");
    typeIn("Variant description", "Foil cover");
    typeIn("Barcode", "75960608603000841");

    expect(await savedBody()).toMatchObject({
      titleOverride: null,
      storyTitleOverride: "Doom",
      issueNumberOverride: "9",
      coverDateOverride: "Sep 2017",
      imprintOverride: "Marvel Knights",
      seriesGroup: "Avengers books",
      copies: [{ format: "Single issue", variantLetter: "B", variantName: "Foil cover", barcode: "75960608603000841" }],
    });
  });

  it("edits the whole title of a comic that isn't named by its number", async () => {
    await renderDialog(makeComic({}, { title: "Haunted Mask", comic: null }));
    typeIn("Title", "The Haunted Mask");

    expect(await savedBody()).toMatchObject({ titleOverride: "The Haunted Mask", storyTitleOverride: null });
  });
});

describe("the comic's Details tab", () => {
  it("saves only the jobs, characters and genres that were changed", async () => {
    await renderDialog(makeComic());
    openTab("Details");
    addTo("Writer", "Mark Waid");
    clickButton("Remove Thor");
    addTo("Genres", "Humor");

    expect(await savedBody()).toMatchObject({
      creatorsOverride: { Writer: ["Mark Waid"] },
      charactersOverride: ["Doctor Doom"],
      genresOverride: ["Superheroes", "Humor"],
    });
  });

  it("follows the credits again after a reset", async () => {
    await renderDialog(makeComic({ creatorsOverride: { Colorist: ["Someone"] } }));
    openTab("Details");

    clickButton("Reset to “Phil Noto”");

    expect(await savedBody()).toMatchObject({ creatorsOverride: {} });
  });

  it("offers an artist only where one is credited", async () => {
    creditsStatus = 500;
    await renderDialog(makeComic());
    openTab("Details");

    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the creators");
    expect(screen.queryByLabelText("Artist")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Penciller")).toBeInTheDocument();
  });
});

describe("the manga Edit window", () => {
  const manga = () => makeEntry("MANGA", { copies: [copy({ format: "Paperback", volumes: [1] })], creatorsOverride: {} });

  it("has volumes in place of an issue number, variant and cover date", async () => {
    await renderDialog(manga());

    const main = within(screen.getByRole("tabpanel", { name: "Main" }));
    for (const label of ["Issue no.", "Variant", "Cover date", "Pages"]) {
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    }
    expect(main.getByLabelText("Series")).toHaveValue("Example");
    fireEvent.click(await main.findByRole("button", { name: "Volume 2" }));

    expect(await savedBody()).toMatchObject({ titleOverride: null, copies: [{ format: "Paperback", volumes: [1, 2] }] });
  });
});
