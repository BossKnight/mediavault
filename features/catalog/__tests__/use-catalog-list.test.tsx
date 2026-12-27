// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCatalogList } from "@/features/catalog/use-catalog-list";
import { clearSavedPages, isListOutdated, markListCurrent, markListsOutdated } from "@/lib/list-return";
import type { CatalogEntry, OwnershipStatus } from "@/types/media";

const navigation = vi.hoisted(() => ({ query: "", replace: vi.fn() }));
const router = vi.hoisted(() => ({ replace: navigation.replace, refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/list",
  useSearchParams: () => new URLSearchParams(navigation.query),
}));

interface PendingRequest {
  url: URL;
  respond: (body: unknown, status?: number) => void;
}
let requests: PendingRequest[];

function entry(id: string, ownership: OwnershipStatus = "WISHLIST"): CatalogEntry {
  return { id, ownership, mediaItem: { title: id, mediaType: "MOVIE" } } as unknown as CatalogEntry;
}

// Ignores the abort signal, as a response already on its way would.
function fetchStub(url: string): Promise<Response> {
  return new Promise((resolve) => {
    requests.push({
      url: new URL(url, "http://test"),
      respond: (body, status = 200) => resolve(new Response(JSON.stringify(body), { status })),
    });
  });
}

function renderList(ownership: OwnershipStatus = "WISHLIST") {
  const onStatsChange = vi.fn();
  const { result } = renderHook(() =>
    useCatalogList({
      ownership,
      initialEntries: [entry("first", ownership)],
      initialNextCursor: "first",
      onStatsChange,
    }),
  );
  return { result, onStatsChange };
}

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const ids = (entries: CatalogEntry[]) => entries.map(({ id }) => id);

beforeEach(() => {
  requests = [];
  navigation.query = "";
  navigation.replace.mockClear();
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchStub);
});
afterEach(() => {
  clearSavedPages();
  markListCurrent("OWNED");
  markListCurrent("WISHLIST");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useCatalogList loading", () => {
  it("does not refetch the page the server already rendered", async () => {
    renderList();

    await act(() => vi.advanceTimersByTimeAsync(500));

    expect(requests).toHaveLength(0);
  });

  it("loads again when an item was changed on its own page", async () => {
    markListsOutdated();

    const { result } = renderList("WISHLIST");
    requests[0]!.respond({ entries: [entry("changed")], nextCursor: null });
    await settle();

    expect(ids(result.current.pages.entries)).toEqual(["changed"]);
    expect(isListOutdated("WISHLIST")).toBe(false);
    expect(isListOutdated("OWNED")).toBe(true);
  });

  it("appends the next page", async () => {
    const { result } = renderList();

    act(() => void result.current.pages.loadMore());
    requests[0]!.respond({ entries: [entry("second")], nextCursor: null });
    await settle();

    expect(requests[0]!.url.searchParams.get("cursor")).toBe("first");
    expect(ids(result.current.pages.entries)).toEqual(["first", "second"]);
    expect(result.current.pages.nextCursor).toBeNull();
  });

  it("loads the list again when the last title was deleted on another device", async () => {
    const { result } = renderList();

    act(() => void result.current.pages.loadMore());
    requests[0]!.respond({ entries: [], nextCursor: null, hasLostPlace: true });
    await settle();
    requests[1]!.respond({ entries: [entry("second"), entry("third")], nextCursor: "third" });
    await settle();

    expect(requests[1]!.url.searchParams.has("cursor")).toBe(false);
    expect(requests[1]!.url.searchParams.get("limit")).toBe("61");
    expect(ids(result.current.pages.entries)).toEqual(["second", "third"]);
    expect(result.current.pages.nextCursor).toBe("third");
  });

  it("returns to every page it had loaded, once", async () => {
    const opened = renderList();
    act(() => void opened.result.current.pages.loadMore());
    requests[0]!.respond({ entries: [entry("second")], nextCursor: "second" });
    await settle();
    act(() => opened.result.current.pages.saveForReturn());

    const returned = renderList();
    const later = renderList();

    expect(ids(returned.result.current.pages.entries)).toEqual(["first", "second"]);
    expect(returned.result.current.pages.nextCursor).toBe("second");
    expect(ids(later.result.current.pages.entries)).toEqual(["first"]);
  });

  it("doesn't return to pages loaded with other filters", () => {
    const opened = renderList("WISHLIST");
    act(() => opened.result.current.pages.saveForReturn());
    navigation.query = "sort=recent";

    const { result } = renderHook(() =>
      useCatalogList({
        ownership: "WISHLIST",
        initialEntries: [entry("by-recent")],
        initialNextCursor: null,
        onStatsChange: vi.fn(),
      }),
    );

    expect(ids(result.current.pages.entries)).toEqual(["by-recent"]);
  });

  it("keeps its length when an item changes", async () => {
    const { result } = renderList();
    act(() => void result.current.pages.loadMore());
    requests[0]!.respond({ entries: [entry("second")], nextCursor: null });
    await settle();

    act(() => result.current.handleDeleted());

    const refresh = requests.find(({ url }) => url.searchParams.has("limit"));
    expect(refresh?.url.searchParams.get("limit")).toBe("2");
  });

  it("drops a slow next page once the search has changed", async () => {
    const { result } = renderList();
    act(() => void result.current.pages.loadMore());
    act(() => result.current.filters.setSearch("match"));
    await act(() => vi.advanceTimersByTimeAsync(300));

    requests[1]!.respond({ entries: [entry("match")], nextCursor: null });
    await settle();
    requests[0]!.respond({ entries: [entry("stale")], nextCursor: "stale" });
    await settle();

    expect(ids(result.current.pages.entries)).toEqual(["match"]);
    expect(result.current.pages.nextCursor).toBeNull();
    expect(result.current.pages.loadingMore).toBe(false);
  });

  it("stays loading while a newer filter's results are still on the way", async () => {
    const { result } = renderList();
    act(() => result.current.filters.setMediaType("GAME"));
    act(() => result.current.filters.setMediaType("BOOK"));

    requests[0]!.respond({ entries: [entry("game")], nextCursor: null });
    await settle();

    expect(result.current.pages.loadingPage).toBe(true);
    expect(ids(result.current.pages.entries)).toEqual(["first"]);
  });

  it("reports a failed reload and recovers on retry", async () => {
    const { result } = renderList();
    act(() => result.current.filters.setMediaType("GAME"));
    requests[0]!.respond({}, 500);
    await settle();

    expect(result.current.pages.loadError).toBe("Couldn't load your wishlist. Try again.");
    expect(result.current.pages.canLoadMore).toBe(false);

    act(() => void result.current.pages.reload());
    requests[1]!.respond({ entries: [], nextCursor: null });
    await settle();

    expect(result.current.pages.loadError).toBeNull();
    expect(result.current.pages.entries).toEqual([]);
  });
});

describe("useCatalogList filters", () => {
  it("writes changed filters to the URL", () => {
    const { result } = renderList();

    act(() => result.current.filters.setMediaType("GAME"));

    expect(navigation.replace).toHaveBeenLastCalledWith("/list?type=GAME", { scroll: false });
  });
});

describe("useCatalogList changes", () => {
  it("refreshes the list and totals only for an item added to this list", async () => {
    const { result, onStatsChange } = renderList("WISHLIST");

    act(() => result.current.handleAdded(entry("owned", "OWNED")));
    expect(requests).toHaveLength(0);

    act(() => result.current.handleAdded(entry("wanted", "WISHLIST")));
    expect(requests.map(({ url }) => url.pathname)).toEqual(["/api/catalog", "/api/catalog/stats"]);
    requests[1]!.respond({ stats: { byMediaType: { MOVIE: 2 } } });
    await settle();
    expect(onStatsChange).toHaveBeenCalledWith({ byMediaType: { MOVIE: 2 } });
  });

  it("asks for the page only after the totals, even when those fail", async () => {
    router.refresh.mockClear();
    const { result } = renderList("WISHLIST");

    act(() => result.current.handleAdded(entry("wanted", "WISHLIST")));
    expect(router.refresh).not.toHaveBeenCalled();
    requests[1]!.respond({}, 500);
    await settle();

    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it("starts on the first title, and saving it isn't a move", async () => {
    const { result } = renderList("WISHLIST");
    expect(result.current.shownEntry?.id).toBe("first");

    act(() => result.current.handleUpdated(entry("first", "WISHLIST")));

    expect(result.current.shownEntry?.id).toBe("first");
    expect(result.current.notice).toBeNull();
  });

  it("goes on to the next title once the shown one is removed", async () => {
    const { result } = renderList("WISHLIST");

    act(() => result.current.handleDeleted());
    expect(result.current.shownEntry).toBeNull();
    requests[0]!.respond({ entries: [entry("second")], nextCursor: null });
    await settle();

    expect(result.current.shownEntry?.id).toBe("second");
  });

  it("closes an item moved to the other list and says where it went", () => {
    const { result } = renderList("WISHLIST");
    act(() => result.current.setSelectedEntry(entry("Alien", "WISHLIST")));

    act(() => result.current.handleUpdated(entry("Alien", "OWNED")));

    expect(result.current.shownEntry).toBeNull();
    expect(result.current.notice).toEqual({
      kind: "moved",
      message: "Moved “Alien” to your vault.",
      elsewhere: true,
      mediaType: "MOVIE",
    });
  });
});
