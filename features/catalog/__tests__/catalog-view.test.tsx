// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogView } from "@/features/catalog/catalog-view";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import type { CatalogEntry, MediaType } from "@/types/media";

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/vault",
  useSearchParams: () => new URLSearchParams(),
}));

function entry(title: string, mediaType: MediaType): CatalogEntry {
  const base = makeEntry(mediaType, { id: title });
  return { ...base, mediaItem: { ...base.mediaItem, id: title, title, overview: `The plot of ${title}` } };
}

// jsdom has no layout, so a test says whether the screen is wide.
function setScreen(wide: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: wide, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

function renderVault(entries = [entry("Alien", "MOVIE")]) {
  render(
    <CatalogView
      ownership="OWNED"
      initialEntries={entries}
      initialNextCursor={null}
      initialStats={{ byMediaType: { MOVIE: 1, TV: 0, GAME: 0, BOOK: 1, COMIC: 0 } }}
      initialLayout="list"
    />,
  );
}

const sections = () => within(screen.getByRole("group", { name: "Media type" }));

let respond: (response: Response) => void;
beforeEach(() => {
  router.push.mockClear();
  setScreen(false);
  vi.stubGlobal("fetch", () => new Promise<Response>((resolve) => (respond = resolve)));
});
afterEach(() => {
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
    ]);
    expect(sections().getByRole("button", { pressed: true })).toHaveTextContent("Movies");
  });

  it("never shows the last section's titles in the next one", async () => {
    renderVault();

    fireEvent.click(sections().getByRole("button", { name: /Books/ }));
    expect(screen.queryByRole("button", { name: "Alien" })).not.toBeInTheDocument();

    respond(new Response(JSON.stringify({ entries: [entry("Dune", "BOOK")], nextCursor: null })));
    expect(await screen.findByRole("button", { name: "Dune" })).toBeInTheDocument();
  });

  it("names the media type when a section is empty", () => {
    renderVault();

    fireEvent.click(sections().getByRole("button", { name: /Games/ }));

    expect(screen.getByText("No games in your vault yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add item" })).toBeInTheDocument();
  });

  it("leaves status out", () => {
    renderVault();

    expect(screen.queryByText(/status|completed/i)).not.toBeInTheDocument();
  });
});

describe("CatalogView opening a title", () => {
  const twoMovies = () => [entry("Alien", "MOVIE"), entry("Heat", "MOVIE")];
  const pane = () => within(screen.getByRole("complementary", { name: "Details" }));

  it("goes to the title's own page on a small screen", () => {
    renderVault();

    fireEvent.click(screen.getByRole("button", { name: "Alien" }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith("/item/Alien");
    expect(screen.queryByText("The plot of Alien")).not.toBeInTheDocument();
  });

  it("shows the first title beside the list on a wide screen, then the one picked", async () => {
    setScreen(true);
    renderVault(twoMovies());
    expect(await pane().findByText("The plot of Alien")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Heat" }));

    expect(await pane().findByText("The plot of Heat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Heat" })).toHaveAttribute("aria-current", "true");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("asks before another title replaces unsaved edits", async () => {
    setScreen(true);
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    renderVault(twoMovies());
    fireEvent.click(await pane().findByRole("button", { name: "Edit" }));
    fireEvent.change(await pane().findByLabelText("Notes"), { target: { value: "Great" } });

    fireEvent.click(screen.getByRole("button", { name: "Heat" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(pane().getByLabelText("Notes")).toHaveValue("Great");

    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Heat" }));
    expect(await pane().findByText("The plot of Heat")).toBeInTheDocument();
  });
});
