// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCatalogFilters } from "@/features/catalog/use-catalog-filters";

const navigation = vi.hoisted(() => ({ query: "", router: { replace: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  usePathname: () => "/vault",
  useSearchParams: () => new URLSearchParams(navigation.query),
}));

const { replace } = navigation.router;
const renderFilters = () => renderHook(() => useCatalogFilters("OWNED"));

beforeEach(() => {
  navigation.query = "";
  replace.mockClear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useCatalogFilters section", () => {
  it("opens on movies unless the URL names another section", () => {
    const { result } = renderFilters();
    expect(result.current.applied.mediaType).toBe("MOVIE");

    navigation.query = "type=GAME";
    expect(renderFilters().result.current.applied.mediaType).toBe("GAME");
  });

  it("keeps the search and sort when the section changes", () => {
    navigation.query = "q=dune&sort=recent";
    const { result } = renderFilters();

    act(() => result.current.setMediaType("BOOK"));

    expect(result.current.applied).toEqual({ q: "dune", mediaType: "BOOK", choices: {}, sort: "recent", descending: false });
  });
});

describe("useCatalogFilters format", () => {
  it("keeps the format in the URL and drops it when the section changes", () => {
    navigation.query = "type=GAME&format=PS5";
    const { result } = renderFilters();
    expect(result.current.applied.choices).toEqual({ format: "PS5" });
    expect(replace).not.toHaveBeenCalled();

    act(() => result.current.setMediaType("MOVIE"));

    expect(result.current.applied.choices).toEqual({});
    expect(replace).toHaveBeenLastCalledWith("/vault", { scroll: false });
  });

  it("ignores a format in a section without that filter", () => {
    navigation.query = "type=COMIC&format=Hardcover";

    expect(renderFilters().result.current.applied.choices).toEqual({});
  });
});

describe("useCatalogFilters author", () => {
  it("combines with the category, and clears on its own", () => {
    navigation.query = "type=BOOK&format=Non-fiction";
    const { result } = renderFilters();

    act(() => result.current.setChoice("author", "Stephen King"));
    expect(replace).toHaveBeenLastCalledWith("/vault?type=BOOK&format=Non-fiction&author=Stephen+King", { scroll: false });

    act(() => result.current.setChoice("author", null));
    expect(result.current.applied.choices).toEqual({ format: "Non-fiction" });
  });
});

describe("useCatalogFilters sort", () => {
  it("keeps the sort when books are narrowed to non-fiction", () => {
    navigation.query = "type=BOOK";
    const { result } = renderFilters();

    act(() => result.current.setChoice("format", "Non-fiction"));

    expect(result.current.applied).toMatchObject({ choices: { format: "Non-fiction" }, sort: "author" });
  });

  it("drops the IMDb sort in a section IMDb doesn't cover", () => {
    navigation.query = "sort=imdb";
    const { result } = renderFilters();
    expect(result.current.applied.sort).toBe("imdb");

    act(() => result.current.setMediaType("TV"));
    expect(result.current.applied.sort).toBe("imdb");

    act(() => result.current.setMediaType("GAME"));
    expect(result.current.applied.sort).toBe("title");
  });

  it("opens books by author and the next section by its own default", () => {
    const { result } = renderFilters();

    act(() => result.current.setMediaType("BOOK"));
    expect(result.current.applied.sort).toBe("author");
    expect(replace).toHaveBeenLastCalledWith("/vault?type=BOOK", { scroll: false });

    act(() => result.current.setMediaType("GAME"));
    expect(result.current.applied.sort).toBe("title");
  });

  it("keeps Recently added in the URL for books, where it isn't the default", () => {
    navigation.query = "type=BOOK";
    const { result } = renderFilters();

    act(() => result.current.setSort("recent"));

    expect(replace).toHaveBeenLastCalledWith("/vault?type=BOOK&sort=recent", { scroll: false });
  });
});

describe("useCatalogFilters URL", () => {
  it.each(["", "q=dune&type=BOOK&sort=title"])("does not reload the page when the URL is already %j", (query) => {
    navigation.query = query;

    renderFilters();
    act(() => vi.advanceTimersByTime(500));

    expect(replace).not.toHaveBeenCalled();
  });

  it("puts a changed filter in the URL", () => {
    const { result } = renderFilters();

    act(() => result.current.setSort("recent"));

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault?sort=recent", { scroll: false });
  });

  it.each(["type=VINYL", "type=MOVIE", "status=COMPLETED"])("drops %s, which it doesn't need, from the URL", (query) => {
    navigation.query = query;

    renderFilters();

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault", { scroll: false });
  });

  it("corrects the URL when an earlier change lands after the filter was undone", () => {
    const { result, rerender } = renderFilters();
    act(() => result.current.setSort("recent"));
    act(() => result.current.setSort("title"));
    replace.mockClear();

    navigation.query = "sort=recent";
    rerender();

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault", { scroll: false });
  });
});
