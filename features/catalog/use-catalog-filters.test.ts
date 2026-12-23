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
const renderFilters = () => renderHook(() => useCatalogFilters({ withStatus: true }));

beforeEach(() => {
  navigation.query = "";
  replace.mockClear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useCatalogFilters URL", () => {
  it.each(["", "q=dune&type=MOVIE&sort=title"])("does not reload the page when the URL is already %j", (query) => {
    navigation.query = query;

    renderFilters();
    act(() => vi.advanceTimersByTime(500));

    expect(replace).not.toHaveBeenCalled();
  });

  it("puts a changed filter in the URL", () => {
    const { result } = renderFilters();

    act(() => result.current.setSort("title"));

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault?sort=title", { scroll: false });
  });

  it("removes values it does not recognize from the URL", () => {
    navigation.query = "type=VINYL";

    renderFilters();

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault", { scroll: false });
  });

  it("corrects the URL when an earlier change lands after the filter was undone", () => {
    const { result, rerender } = renderFilters();
    act(() => result.current.setSort("title"));
    act(() => result.current.setSort("recent"));
    replace.mockClear();

    navigation.query = "sort=title";
    rerender();

    expect(replace).toHaveBeenCalledExactlyOnceWith("/vault", { scroll: false });
  });
});
