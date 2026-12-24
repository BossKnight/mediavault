// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogView } from "@/features/catalog/catalog-view";
import type { CatalogEntry, MediaType } from "@/types/media";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/vault",
  useSearchParams: () => new URLSearchParams(),
}));

function entry(title: string, mediaType: MediaType): CatalogEntry {
  return {
    id: title,
    ownership: "OWNED",
    status: "COMPLETED",
    platforms: [],
    rating: null,
    titleOverride: null,
    coverUrlOverride: null,
    mediaItem: { id: title, title, mediaType, releaseDate: null, coverUrl: null, genres: [], imdbRating: null },
  } as unknown as CatalogEntry;
}

function renderVault() {
  render(
    <CatalogView
      ownership="OWNED"
      initialEntries={[entry("Alien", "MOVIE")]}
      initialNextCursor={null}
      initialStats={{ byMediaType: { MOVIE: 1, TV: 0, GAME: 0, BOOK: 1, COMIC: 0 } }}
      initialLayout="list"
    />,
  );
}

const sections = () => within(screen.getByRole("group", { name: "Media type" }));

let respond: (response: Response) => void;
beforeEach(() => {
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
