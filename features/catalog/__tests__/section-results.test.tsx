// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { SectionResults } from "@/features/catalog/section-results";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import { CATALOG_PAGE_SIZE } from "@/lib/page-size";
import type { CatalogLayout, MediaType } from "@/types/media";

// jsdom has no layout, so a test says which elements come near the screen.
const watched = new Map<Element, () => void>();
class FakeIntersectionObserver {
  private elements: Element[] = [];
  constructor(private callback: (changes: { isIntersecting: boolean }[]) => void) {}
  observe(element: Element) {
    this.elements.push(element);
    watched.set(element, () => this.callback([{ isIntersecting: true }]));
  }
  disconnect() {
    this.elements.forEach((element) => watched.delete(element));
  }
}

const loadMore = vi.fn();

function renderResults(
  layout: CatalogLayout,
  pages: Partial<ReturnType<typeof useCatalogPages>> = {},
  mediaType: MediaType = "MOVIE",
  count = 70,
) {
  const entries = Array.from({ length: count }, (_, index) =>
    makeEntry(mediaType, { id: `entry-${index}`, titleOverride: `Title ${index}` }),
  );
  render(
    <SectionResults
      ownership="OWNED"
      mediaType={mediaType}
      layout={layout}
      sort="recent"
      descending={false}
      onSort={vi.fn()}
      onEdit={vi.fn()}
      entries={entries}
      pages={{
        entries,
        nextCursor: "entry-69",
        narrowedFilters: undefined,
        loadingPage: false,
        loadingMore: false,
        canLoadMore: true,
        loadError: null,
        listKey: "",
        loadMoreError: null,
        reload: vi.fn(),
        refreshLoaded: vi.fn(),
        loadMore,
        saveForReturn: vi.fn(),
        ...pages,
      }}
      highlightedIds={new Set()}
      selectedId={null}
      onSelect={vi.fn()}
      emptyState={null}
    />,
  );
}

const endOfList = () => screen.getByRole("button", { name: /Load more|Try again/ }).parentElement;

beforeEach(() => {
  loadMore.mockClear();
  watched.clear();
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SectionResults", () => {
  it.each(["grid", "list"] as const)("draws titles far down the %s only once they're near", async (layout) => {
    renderResults(layout);
    // The list loads when it's first shown.
    expect(await screen.findByRole("button", { name: "Title 59" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Title 60" })).not.toBeInTheDocument();

    const end = endOfList();
    act(() => [...watched].filter(([element]) => element !== end).forEach(([, comeNear]) => comeNear()));

    expect(screen.getByRole("button", { name: "Title 69" })).toBeInTheDocument();
  });

  it("draws games of mixed shapes once they're near", () => {
    renderResults("grid", {}, "GAME");
    expect(screen.queryByRole("button", { name: "Title 60" })).not.toBeInTheDocument();

    const end = endOfList();
    const lastBlank = [...watched].filter(([element]) => element !== end).at(-1);
    act(() => lastBlank?.[1]());

    expect(screen.getByRole("button", { name: "Title 60" })).toBeInTheDocument();
  });

  it("loads more as the end of the list comes near", () => {
    renderResults("grid");

    const end = endOfList();
    act(() => end && watched.get(end)?.());

    expect(loadMore).toHaveBeenCalledOnce();
  });

  it("gets the second page ready once the first screen's covers are there", () => {
    renderResults("grid", {}, "MOVIE", CATALOG_PAGE_SIZE);

    expect(loadMore).toHaveBeenCalledOnce();
  });

  it("leaves later pages until the end of the list comes near", () => {
    renderResults("grid", {}, "MOVIE", CATALOG_PAGE_SIZE + 1);

    expect(loadMore).not.toHaveBeenCalled();
  });

  it("waits for a tap after a failed load", () => {
    renderResults("grid", { loadMoreError: "Couldn't load more items." });

    const end = endOfList();

    expect(end && watched.has(end)).toBe(false);
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });
});
