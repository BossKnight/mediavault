// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogCards } from "@/features/catalog/catalog-cards";
import { CatalogTable } from "@/features/catalog/catalog-table";
import { CatalogView } from "@/features/catalog/catalog-view";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { clearSavedPages } from "@/lib/list-return";
import type { CatalogEntry, CatalogLayout, MediaType } from "@/types/media";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
let address = "type=BOOK";
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/vault",
  useSearchParams: () => new URLSearchParams(address),
}));

function entryOf(title: string, mediaType: MediaType, fields: Partial<CatalogEntry> = {}): CatalogEntry {
  const base = makeEntry(mediaType, { id: title, ...fields });
  return { ...base, mediaItem: { ...base.mediaItem, id: title, title, ...fields.mediaItem } };
}

const books = () => [
  entryOf("Dracula", "BOOK", { copies: [copy({ isbn: "9781435159570", publisher: "Barnes & Noble", publicationDate: "2015" })] }),
  entryOf("Emma", "BOOK"),
];

function setScreen(screenKind: "wide window" | "tablet") {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: screenKind === "wide window" || query.includes("min-width: 6"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

async function renderVault(initialLayout: CatalogLayout, entries = books()) {
  render(
    <CatalogView
      ownership="OWNED"
      initialEntries={entries}
      initialNextCursor={null}
      initialStats={{ byMediaType: { MOVIE: 1, TV: 0, GAME: 0, BOOK: 2, MANGA: 0, COMIC: 0 }, filters: {} }}
      initialLayout={initialLayout}
    />,
  );
  // The table and the cards are each loaded when first shown.
  await screen.findByRole("button", { name: initialLayout === "list" ? "Edit Emma" : /^Emma/ });
}

// The plain list for phones is there too, hidden by CSS, which jsdom doesn't load.
const table = () => within(screen.getAllByRole("table")[0]!);
const heading = (name: string) => table().getByRole("columnheader", { name });

const fetchMock = vi.fn((url: string) => new Promise<Response>(() => url));
beforeEach(() => {
  address = "type=BOOK";
  router.push.mockClear();
  router.replace.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  setScreen("wide window");
});
afterEach(() => {
  clearSavedPages();
  vi.unstubAllGlobals();
});

describe("the table's rows", () => {
  it("show a numbered book's place in its series under its title", async () => {
    await renderVault("list", [...books(), entryOf("Ghost Camp", "BOOK", { seriesNumber: "Goosebumps #45" })]);

    const cell = table().getByRole("button", { name: "Ghost Camp" }).closest("td")!;

    expect(within(cell).getByText("Goosebumps #45")).toBeInTheDocument();
  });
});

describe("the table's rows far down the list", () => {
  it("keep a line's space for a series number and for each copy that differs", () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    const copies = [copy({ format: "Paperback" }), copy({ format: "Hardcover" }), copy({ format: "Audiobook" })];
    const drawn = Array.from({ length: 60 }, (_, index) => entryOf(`Book ${index}`, "BOOK"));
    const waiting = [
      entryOf("Plain", "BOOK"),
      entryOf("Numbered", "BOOK", { seriesNumber: "Goosebumps #1" }),
      entryOf("Three copies", "BOOK", { copies }),
    ];

    const { container } = render(
      <CatalogTable
        mediaType="BOOK"
        entries={[...drawn, ...waiting]}
        sort="author"
        descending={false}
        onSort={vi.fn()}
        onSelect={vi.fn()}
        onEdit={vi.fn()}
        highlightedIds={new Set()}
        selectedId={null}
      />,
    );

    const heights = [...container.querySelectorAll<HTMLElement>("tr[aria-hidden]")].map((row) => row.style.height);
    expect(heights).toEqual(["37px", "57px", "77px"]);
  });
});

describe("the table's headings", () => {
  it("sort by a column, then turn it around", async () => {
    await renderVault("list");
    fireEvent.click(within(heading("Publisher")).getByRole("button"));
    expect(heading("Publisher")).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("combobox", { name: "Sort" })).toHaveValue("publisher");

    fireEvent.click(within(heading("Publisher")).getByRole("button"));
    expect(heading("Publisher")).toHaveAttribute("aria-sort", "descending");
    expect(router.replace).toHaveBeenLastCalledWith("/vault?type=BOOK&sort=publisher&dir=desc", { scroll: false });
    expect(fetchMock.mock.lastCall?.[0]).toContain("sort=publisher&dir=desc");
  });

  it("turn the author order around, with each author's books under their name", async () => {
    const stine = { ...makeEntry("BOOK").mediaItem, author: { name: "R.L. Stine", filedAs: "Stine, R.L." } };
    await renderVault("list", [...books(), entryOf("Ghost Beach", "BOOK", { mediaItem: { ...stine, id: "g", title: "Ghost Beach" } })]);
    expect(table().getAllByRole("rowheader").map(({ textContent }) => textContent)).toEqual(["Unknown author", "Stine, R.L."]);
    expect(table().queryByRole("cell", { name: "R.L. Stine" })).not.toBeInTheDocument();

    fireEvent.click(table().getByRole("button", { name: "Author" }));

    expect(router.replace).toHaveBeenLastCalledWith(expect.stringContaining("dir=desc"), { scroll: false });
  });

  it("give authors a column again in any other order", async () => {
    address = "type=BOOK&sort=title";

    await renderVault("list");

    expect(heading("Author")).toBeInTheDocument();
    expect(table().queryByRole("rowheader")).not.toBeInTheDocument();
  });

  it("start from the order in the address", async () => {
    address = "type=BOOK&sort=pages&dir=desc";

    await renderVault("list");

    expect(heading("Pages")).toHaveAttribute("aria-sort", "descending");
  });
});

describe("the table's pencil", () => {
  const editButton = (title: string) => table().getByRole("button", { name: `Edit ${title}` });

  it("opens a book straight in Edit, over the table", async () => {
    await renderVault("list");

    fireEvent.click(editButton("Emma"));

    const editWindow = within(await screen.findByRole("dialog", { name: "Edit Emma" }));
    expect(editWindow.getByRole("button", { name: "Save" })).toBeInTheDocument();
  });

  it("opens only the details from a row", async () => {
    await renderVault("list");

    fireEvent.click(table().getByRole("button", { name: "Emma" }));

    const drawer = within(await screen.findByRole("dialog", { name: "Details" }));
    expect(await drawer.findByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  it("goes to the book's own page on a tablet", async () => {
    setScreen("tablet");
    await renderVault("list");

    fireEvent.click(editButton("Emma"));

    expect(router.push).toHaveBeenCalledExactlyOnceWith("/item/Emma?edit=1");
  });
});

describe("Cards", () => {
  const layouts = () => within(screen.getByRole("group", { name: "Display" }));

  it("are offered for books but not movies, which show thumbnails instead", async () => {
    await renderVault("cards");
    expect(layouts().getByRole("button", { pressed: true })).toHaveTextContent("Cards");
    expect(screen.getByRole("button", { name: /Dracula.*ISBN 9781435159570.*Barnes & Noble · 2015/ })).toBeInTheDocument();

    fireEvent.click(within(screen.getByRole("group", { name: "Media type" })).getByRole("button", { name: /Movies/ }));

    await waitFor(() => expect(layouts().queryByRole("button", { name: "Cards" })).not.toBeInTheDocument());
    expect(layouts().getByRole("button", { pressed: true })).toHaveTextContent("Thumbnails");
  });

  it("open for books in place of saved thumbnails, which other sections still show", async () => {
    await renderVault("grid");
    expect(layouts().getAllByRole("button").map(({ textContent }) => textContent)).toEqual(["Cards", "List"]);
    expect(layouts().getByRole("button", { pressed: true })).toHaveTextContent("Cards");
    expect(screen.getByRole("button", { name: /Dracula.*ISBN 9781435159570/ })).toBeInTheDocument();

    fireEvent.click(within(screen.getByRole("group", { name: "Media type" })).getByRole("button", { name: /Movies/ }));

    await waitFor(() => expect(layouts().getByRole("button", { pressed: true })).toHaveTextContent("Thumbnails"));
  });

  it.each([
    { volumeCount: 15, expected: "Vol. 1–2 (2 of 15)" },
    { volumeCount: null, expected: "Vol. 1–2" },
    { volumeCount: 1, expected: "Vol. 1–2" },
  ])("show the manga volumes owned when $volumeCount are known to be out", ({ volumeCount, expected }) => {
    const comic = { seriesName: "Naruto", seriesStartYear: null, issueNumber: null, publisher: null, volumeCount };
    const base = makeEntry("MANGA", { volumeRuns: "1–2", copies: [copy({ volumes: [1, 2] })] });
    const entry = { ...base, mediaItem: { ...base.mediaItem, comic } };

    render(<CatalogCards entries={[entry]} onSelect={vi.fn()} highlightedIds={new Set()} selectedId={null} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("name a comic by its series and number, with the publisher's logo", () => {
    const comic = { seriesName: "Avengers", seriesStartYear: 2016, issueNumber: "8", publisher: "Marvel", publisherLogoUrl: "https://media.versedb.com/m.png" };
    const base = makeEntry("COMIC", { seriesLabel: "Avengers" });
    const issue = { ...base, mediaItem: { ...base.mediaItem, title: "Avengers #8", releaseDate: "2017-06-07T00:00:00.000Z", comic } };

    render(<CatalogCards entries={[issue]} highlightedIds={new Set()} selectedId={null} onSelect={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Avengers \(2016\) #8.*Jun 7, 2017.*Marvel/ })).toBeInTheDocument();
    fireEvent.error(screen.getByRole("img", { name: "Marvel" }));
    expect(screen.queryByRole("img", { name: "Marvel" })).not.toBeInTheDocument();
    expect(screen.getByText("Marvel")).toBeInTheDocument();
  });
});
