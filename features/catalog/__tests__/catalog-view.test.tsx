// @vitest-environment jsdom
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogView } from "@/features/catalog/catalog-view";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { clearSavedPages } from "@/lib/list-return";
import type { CatalogEntry, CatalogLayout, MediaType } from "@/types/media";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
const searchParams = vi.hoisted(() => new URLSearchParams());
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/vault",
  useSearchParams: () => searchParams,
}));

function entry(title: string, mediaType: MediaType): CatalogEntry {
  const base = makeEntry(mediaType, { id: title });
  return { ...base, mediaItem: { ...base.mediaItem, id: title, title, overview: `The plot of ${title}` } };
}

// jsdom has no layout, so a test says what kind of screen it's on.
function setScreen(screen: "wide window" | "narrow window" | "phone") {
  const matches = (query: string) => (query.includes("min-width") ? screen === "wide window" : screen !== "phone");
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matches(query),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function renderVault(entries = [entry("Alien", "MOVIE")], gameCount = 0, layout: CatalogLayout = "list") {
  render(
    <CatalogView
      ownership="OWNED"
      initialEntries={entries}
      initialNextCursor={null}
      initialStats={{ byMediaType: { MOVIE: 1, TV: 0, GAME: gameCount, BOOK: 1, MANGA: 0, COMIC: entries.filter(({ mediaItem }) => mediaItem.mediaType === "COMIC").length }, filters: { MOVIE: [{ key: "format", total: 1, options: [{ value: "VHS", label: "VHS", count: 0 }, { value: "DVD", label: "DVD", count: 1 }] }] } }}
      initialLayout={layout}
    />,
  );
}

const sections = () => within(screen.getByRole("group", { name: "Media type" }));

let respond: (response: Response) => void;
beforeEach(() => {
  router.push.mockClear();
  setScreen("phone");
  vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (respond = resolve)));
});
afterEach(() => {
  clearSavedPages();
  searchParams.delete("type");
  vi.unstubAllGlobals();
});

describe("CatalogView sections", () => {
  it("opens on movies, with no combined section", () => {
    renderVault();

    expect(sections().getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Movies1",
      "TV shows0",
      "Games0",
      "Books1",
      "Comics0",
      "Manga0",
    ]);
    expect(sections().getByRole("button", { pressed: true })).toHaveTextContent("Movies");
  });

  it("never shows the last section's titles in the next one", async () => {
    renderVault();

    fireEvent.click(sections().getByRole("button", { name: /Books/ }));
    expect(screen.queryByRole("button", { name: "Alien" })).not.toBeInTheDocument();

    respond(new Response(JSON.stringify({ entries: [entry("Dune", "BOOK")], nextCursor: null })));
    // In the table, and in the list for phones, which CSS chooses between.
    expect((await screen.findAllByRole("button", { name: "Dune" })).length).toBeGreaterThan(0);
  });

  it("names the media type when a section is empty", async () => {
    renderVault();

    fireEvent.click(sections().getByRole("button", { name: /Games/ }));

    expect(await screen.findByText("No games in your vault yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add item" })).toBeInTheDocument();
  });

  it("leaves status out", () => {
    renderVault();

    expect(screen.queryByText(/status|completed/i)).not.toBeInTheDocument();
  });
});

describe("CatalogView format filter", () => {
  it("loads one format and offers all of them again when it has none", async () => {
    renderVault();
    const format = within(screen.getByRole("group", { name: "Format", hidden: true }));

    fireEvent.click(format.getByRole("button", { name: /^VHS/, hidden: true }));
    respond(new Response(JSON.stringify({ entries: [], nextCursor: null })));
    fireEvent.click(await screen.findByRole("button", { name: "Clear filters" }));

    expect(format.getByRole("button", { name: /^All movies/, hidden: true })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("CatalogView search that finds nothing", () => {
  const detailsBox = () => screen.queryByRole("complementary", { name: "Details" });
  const findNothing = async () => {
    fireEvent.change(screen.getByRole("textbox", { name: /^Filter by/ }), { target: { value: "zelda" } });
    await waitFor(() => expect(screen.getAllByText("Updating...").length).toBeGreaterThan(0));
    respond(new Response(JSON.stringify({ entries: [], nextCursor: null })));
    await screen.findByText("No movies match “zelda”");
  };

  it("opens another section's matches with the search still in place", async () => {
    renderVault(undefined, 5);
    await findNothing();
    respond(new Response(JSON.stringify({ matches: [{ mediaType: "GAME", count: 2 }] })));

    fireEvent.click(await screen.findByRole("button", { name: "2 in Games" }));

    expect(sections().getByRole("button", { pressed: true })).toHaveTextContent("Games");
    expect(screen.getByRole("textbox", { name: /^Filter by/ })).toHaveValue("zelda");
  });

  it("leaves out the empty details box", async () => {
    setScreen("wide window");
    renderVault();
    expect(detailsBox()).toBeInTheDocument();

    await findNothing();

    expect(detailsBox()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hide details" })).not.toBeInTheDocument();
  });

  it("keeps the details of a title that was opened", async () => {
    setScreen("wide window");
    renderVault([entry("Alien", "MOVIE"), entry("Heat", "MOVIE")]);
    fireEvent.click(screen.getByRole("button", { name: "Heat" }));

    await findNothing();

    expect(detailsBox()).toBeInTheDocument();
  });
});

describe("CatalogView filter button on phones", () => {
  it("opens the list, then closes and shows the choice", async () => {
    renderVault();
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Filters" }));

    fireEvent.click(dialog.getByRole("button", { name: "DVD 1" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Filters 1 in use" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "Remove filter Format: DVD" })).toBeInTheDocument();
  });
});

describe("CatalogView opening a title", () => {
  const twoMovies = () => [entry("Alien", "MOVIE"), entry("Heat", "MOVIE")];
  const pane = () => within(screen.getByRole("complementary", { name: "Details" }));

  it("goes to the title's own page on a phone", () => {
    renderVault();

    fireEvent.click(screen.getByRole("button", { name: "Alien" }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith("/item/Alien");
    expect(screen.queryByText("The plot of Alien")).not.toBeInTheDocument();
  });

  it("shows the first title beside the list in a wide window, then the one picked", async () => {
    setScreen("wide window");
    renderVault(twoMovies());
    expect(await pane().findByText("The plot of Alien")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Heat" }));

    expect(await pane().findByText("The plot of Heat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Heat" })).toHaveAttribute("aria-current", "true");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("slides the title's details over the list in a narrow window", async () => {
    setScreen("narrow window");
    renderVault(twoMovies());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const title = screen.getByRole("button", { name: "Heat" });
    title.focus();
    fireEvent.click(title);

    const drawer = within(await screen.findByRole("dialog", { name: "Details" }));
    expect(await drawer.findByText("The plot of Heat")).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();

    fireEvent.click(drawer.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(title).toHaveFocus());
  });
});

describe("CatalogView editing a game", () => {
  it("shows the game that editing ended on, with its Edit button focused", async () => {
    setScreen("wide window");
    searchParams.set("type", "GAME");
    renderVault([entry("Halo", "GAME"), entry("Mario", "GAME")], 2);
    const pane = within(screen.getByRole("complementary", { name: "Details" }));
    fireEvent.click(await pane.findByRole("button", { name: "Edit" }));

    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await pane.findByText("The plot of Mario")).toBeInTheDocument();
    await waitFor(() => expect(pane.getByRole("button", { name: "Edit" })).toHaveFocus());
  });
});

describe("CatalogView details box", () => {
  afterEach(() => {
    document.cookie = "mediavault-details=; max-age=0; path=/";
  });

  it("hides and shows the details beside the list, and remembers the choice", () => {
    setScreen("wide window");
    renderVault();
    expect(screen.getByRole("complementary", { name: "Details" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide details" }));

    expect(screen.queryByRole("complementary", { name: "Details" })).not.toBeInTheDocument();
    expect(document.cookie).toContain("mediavault-details=hidden");

    fireEvent.click(screen.getByRole("button", { name: "Show details" }));

    expect(screen.getByRole("complementary", { name: "Details" })).toBeInTheDocument();
  });
});
