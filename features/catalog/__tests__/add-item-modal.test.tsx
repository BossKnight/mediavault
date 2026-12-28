// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddItemModal } from "@/features/catalog/add-item-modal";
import { parseAddDraft } from "@/lib/add-draft";
import type { OwnershipStatus, UnifiedSearchResult } from "@/types/media";

function result(title: string, mediaType: UnifiedSearchResult["mediaType"]): UnifiedSearchResult {
  return {
    source: mediaType === "GAME" ? "RAWG" : "TMDB",
    externalId: title,
    mediaType,
    title,
    releaseDate: "2018-01-25",
    coverUrl: null,
    overview: null,
    genres: [],
    creator: null,
    isbn: null,
  };
}

// Search responses by type; a number is an HTTP error status.
let responses: Record<string, UnifiedSearchResult[] | number>;
const fetchMock = vi.fn(async (url: string) => {
  const type = new URL(url, "http://test").searchParams.get("type")!;
  const response = responses[type] ?? [];
  return typeof response === "number"
    ? new Response(JSON.stringify({ error: "nope" }), { status: response })
    : new Response(JSON.stringify({ results: response }), { status: 200 });
});
const searchedTypes = () =>
  fetchMock.mock.calls.map(([url]) => new URL(url, "http://test").searchParams.get("type"));

const stubPointer = (precise: boolean) =>
  vi.stubGlobal("matchMedia", () => ({ matches: precise, addEventListener: () => {}, removeEventListener: () => {} }));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  stubPointer(false);
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function search(text: string) {
  render(
    <AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} />,
  );
  fireEvent.change(screen.getByLabelText("Search"), { target: { value: text } });
  // Past the search box's 300 ms debounce.
  await act(() => vi.advanceTimersByTimeAsync(350));
}

describe("AddItemModal clearing the search", () => {
  it("empties the search and its results, and keeps the media type", async () => {
    responses = { game: [result("Celeste", "GAME")] };
    await search("Celeste");
    fireEvent.click(await screen.findByRole("button", { name: "Games (1)" }));
    await screen.findByRole("button", { name: /Celeste/ });

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    await act(() => vi.advanceTimersByTimeAsync(350));

    expect(screen.getByLabelText("Search")).toHaveValue("");
    expect(screen.getByLabelText("Search")).toHaveFocus();
    expect(screen.queryByRole("button", { name: /Celeste/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Game", pressed: true })).toBeInTheDocument();
  });
});

describe("AddItemModal search with no results in the chosen type", () => {
  it("points to the types that do have results, and switches without searching again", async () => {
    responses = { movie: [], tv: [], game: [result("Celeste", "GAME")], book: [] };
    await search("Celeste");

    expect(await screen.findByText("No movies match “Celeste”.")).toBeInTheDocument();
    const games = await screen.findByRole("button", { name: "Games (1)" });
    expect(screen.queryByRole("button", { name: /TV shows|Books/ })).not.toBeInTheDocument();
    expect(searchedTypes().sort()).toEqual(["book", "comic", "game", "manga", "movie", "tv"]);

    fireEvent.click(games);
    expect(await screen.findByRole("button", { name: /Celeste/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Game", pressed: true })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(6);
    expect(screen.getByLabelText("Search")).toHaveFocus();
  });

  it("says so when no type has results", async () => {
    responses = { movie: [], tv: [], game: [], book: [] };
    await search("zzzz");

    expect(
      await screen.findByText("Nothing in other types either. Check the spelling, or scan the barcode."),
    ).toBeInTheDocument();
  });

  it("leaves out a type whose search failed", async () => {
    responses = { movie: [], tv: 502, game: [result("Celeste", "GAME")], book: [] };
    await search("Celeste");

    expect(await screen.findByRole("button", { name: "Games (1)" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /TV shows/ })).not.toBeInTheDocument();
  });

  it("doesn't search other types when the chosen one has results", async () => {
    responses = { movie: [result("Arrival", "MOVIE")] };
    await search("Arrival");

    expect(await screen.findByRole("button", { name: /Arrival/ })).toBeInTheDocument();
    expect(searchedTypes()).toEqual(["movie"]);
  });
});

const copyOf = (format: string | null, fields = {}) => ({ format, edition: null, seasons: [], completeSeries: false, ...fields });
const readAddDraft = () => parseAddDraft(sessionStorage.getItem("mediavault:add-draft"));

describe("AddItemModal drafts", () => {
  const celeste = { ...result("Celeste", "GAME"), availablePlatforms: ["Switch", "PC"] };

  function renderWithDraft() {
    render(
      <AddItemModal
        open
        onOpenChange={() => {}}
        returnFocusTo={{ current: null }}
        onAdded={() => {}}
        draft={{ result: celeste, copies: [copyOf("PC")] }}
      />,
    );
  }

  beforeEach(() => sessionStorage.clear());

  it("opens a draft on the confirm step, with its copies, and keeps it while unsaved", () => {
    renderWithDraft();

    expect(screen.getByText("Celeste")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PC", pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Nintendo Switch" }));
    expect(readAddDraft()?.copies).toEqual([copyOf("Switch")]);
  });

  it("drops the draft on Back", () => {
    renderWithDraft();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(readAddDraft()).toBeNull();
  });

  it("drops the draft once saved, and keeps it when the session has expired", async () => {
    let status = 401;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        status === 401
          ? new Response(JSON.stringify({ error: "Unauthorized" }), { status })
          : new Response(JSON.stringify({
              entry: { id: "e1", ownership: "OWNED", platforms: ["PC"], mediaItem: celeste },
            }), {
              status,
            }),
      ),
    );
    renderWithDraft();

    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("session expired");
    expect(readAddDraft()?.result.title).toBe("Celeste");

    status = 201;
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    expect(await screen.findByRole("button", { name: "Add another" })).toBeInTheDocument();
    expect(readAddDraft()).toBeNull();
  });
});

// jsdom has no AnimationEvent, so React listens for the prefixed name.
function shakeEnds(element: HTMLElement) {
  act(() => {
    element.dispatchEvent(new Event("webkitAnimationEnd", { bubbles: true }));
    element.dispatchEvent(new Event("animationend", { bubbles: true }));
  });
}

describe("AddItemModal save button", () => {
  const celeste = result("Celeste", "GAME");
  const entry = { id: "e1", ownership: "OWNED", platforms: [], mediaItem: celeste };

  function renderConfirm(respond: () => Response | Promise<Response>) {
    vi.stubGlobal("fetch", vi.fn(async () => respond()));
    render(
      <AddItemModal
        open
        onOpenChange={() => {}}
        returnFocusTo={{ current: null }}
        onAdded={() => {}}
        draft={{ result: celeste, copies: [] }}
      />,
    );
    return screen.getByRole("button", { name: "Add to vault" });
  }

  beforeEach(() => sessionStorage.clear());

  it("shows loading, then a check, then moves on to the confirmation", async () => {
    let finish!: (response: Response) => void;
    const save = renderConfirm(() => new Promise((resolve) => (finish = resolve)));
    save.focus();

    fireEvent.click(save);
    expect(save).toHaveAttribute("data-state", "loading");
    expect(save).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Saving “Celeste”...");
    // A second click while saving doesn't post again.
    fireEvent.click(save);
    expect(fetch).toHaveBeenCalledTimes(1);

    await act(async () => finish(new Response(JSON.stringify({ entry }), { status: 201 })));
    expect(save).toHaveAttribute("data-state", "success");
    expect(screen.getByRole("status")).toHaveTextContent("Added “Celeste” to your vault.");
    expect(screen.queryByRole("button", { name: "Add another" })).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(320));
    expect(screen.getByRole("button", { name: "Add another" })).toBeInTheDocument();
  });

  it("shakes for rejected input, but not for a duplicate", async () => {
    let status = 400;
    const save = renderConfirm(() => new Response(JSON.stringify({ error: "Too many platforms" }), { status }));

    fireEvent.click(save);
    await screen.findByRole("alert");
    expect(save).toHaveAttribute("data-state", "error");
    shakeEnds(save);
    expect(save).toHaveAttribute("data-state", "idle");

    status = 409;
    fireEvent.click(save);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(save).toHaveAttribute("data-state", "idle");
  });
});

describe("AddItemModal repeat adds", () => {
  const ttyd2004 = { ...result("Paper Mario: The Thousand-Year Door", "GAME"), externalId: "1", releaseDate: "2004-07-22", availablePlatforms: ["GameCube"] };
  const ttyd2024 = { ...result("Paper Mario: The Thousand-Year Door", "GAME"), externalId: "2", releaseDate: "2024-05-23", availablePlatforms: ["Switch"] };

  function renderGames() {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          const body = JSON.parse(String(init.body));
          return new Response(
            JSON.stringify({ entry: { id: body.externalId, ownership: body.ownership, platforms: [], mediaItem: body } }),
            { status: 201 },
          );
        }
        const type = new URL(url, "http://test").searchParams.get("type");
        return new Response(JSON.stringify({ results: type === "game" ? [ttyd2004, ttyd2024] : [] }));
      }),
    );
    const view = render(
      <AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Game" }));
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Paper Mario" } });
    return view;
  }

  beforeEach(() => sessionStorage.clear());

  it("tells same-named games apart by year and platform", async () => {
    renderGames();
    await act(() => vi.advanceTimersByTimeAsync(350));

    expect(await screen.findByRole("button", { name: /2004 · GameCube/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /2024 · Nintendo Switch/ })).toBeInTheDocument();
  });

  it("clears the search after Add another, keeps the type, and marks what was added", async () => {
    renderGames();
    await act(() => vi.advanceTimersByTimeAsync(350));
    fireEvent.click(await screen.findByRole("button", { name: /2004 · GameCube/ }));
    fireEvent.click(screen.getByRole("button", { name: "GameCube" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    await act(() => vi.advanceTimersByTimeAsync(400));

    fireEvent.click(screen.getByRole("button", { name: "Add another" }));

    const input = screen.getByLabelText("Search");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
    expect(screen.queryByRole("button", { name: /Paper Mario/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Game", pressed: true })).toBeInTheDocument();

    // Typing right away doesn't bring the old search back.
    fireEvent.change(input, { target: { value: "P" } });
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.queryByRole("button", { name: /Paper Mario/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Searching...")).not.toBeInTheDocument();

    // The same title again shows which one was just added, without a new request.
    fireEvent.change(input, { target: { value: "Paper Mario" } });
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(await screen.findByRole("button", { name: /2004 · GameCube.*In your vault/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /2024 · Nintendo Switch/ })).not.toHaveTextContent("In your vault");
    expect(vi.mocked(fetch).mock.calls.filter(([, init]) => !init?.method)).toHaveLength(1);
  });

  it("keeps the search after Back, selected, without searching again", async () => {
    renderGames();
    await act(() => vi.advanceTimersByTimeAsync(350));
    fireEvent.click(await screen.findByRole("button", { name: /2004 · GameCube/ }));

    fireEvent.click(screen.getByRole("button", { name: "Back" }));

    const input = screen.getByLabelText<HTMLInputElement>("Search");
    expect(input).toHaveValue("Paper Mario");
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, "Paper Mario".length]);
    expect(screen.getByRole("button", { name: /2024 · Nintendo Switch/ })).toBeInTheDocument();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });
});

describe("AddItemModal seasons", () => {
  const show = { ...result("Silicon Valley", "TV"), externalId: "60573", releaseDate: "2014-04-06" };
  let posted: Record<string, unknown> | null;

  function renderShow(details: () => Response) {
    posted = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "POST") {
          posted = JSON.parse(String(init.body));
          const entry = { id: "e1", ownership: "OWNED", platforms: ["Blu-Ray"], ownedSeasons: [4, 5], completeSeries: false, mediaItem: show };
          return new Response(JSON.stringify({ entry }), { status: 201 });
        }
        return details();
      }),
    );
    render(
      <AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} draft={{ result: show, copies: [] }} />,
    );
  }

  beforeEach(() => sessionStorage.clear());

  it("offers a chip per season and saves the ones picked", async () => {
    renderShow(() => new Response(JSON.stringify({ result: { ...show, seasonCount: 6 } })));

    fireEvent.click(await screen.findByRole("button", { name: "Season 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Season 5" }));
    expect(screen.getAllByRole("button", { name: /^Season \d$/ })).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Season 5" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));

    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(posted).toMatchObject({ copies: [copyOf("Blu-Ray", { seasons: [4, 5] })] });
    expect(screen.getByText("Seasons 4–5 · Blu-Ray")).toBeInTheDocument();
  });

  it("offers more seasons on request when the count can't be looked up", async () => {
    renderShow(() => new Response(JSON.stringify({ error: "down" }), { status: 502 }));

    fireEvent.click(await screen.findByRole("button", { name: "Season 4" }));
    fireEvent.click(screen.getByRole("button", { name: "More seasons" }));
    expect(screen.getByRole("button", { name: "Season 11" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Season 12" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(posted).toMatchObject({ copies: [copyOf(null, { seasons: [4, 12] })] });
  });

  it("sends the chosen format to the wishlist as the one wanted", async () => {
    renderShow(() => new Response(JSON.stringify({ result: { ...show, seasonCount: 6 } })));
    fireEvent.click(await screen.findByRole("button", { name: "Blu-Ray" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to wishlist" }));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(posted).toMatchObject({ ownership: "WISHLIST", copies: [], wantedFormat: "Blu-Ray" });
  });

  it("sends no copies to the wishlist", async () => {
    renderShow(() => new Response(JSON.stringify({ result: { ...show, seasonCount: 6 } })));
    fireEvent.click(await screen.findByRole("button", { name: "Season 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to wishlist" }));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(posted).toMatchObject({ ownership: "WISHLIST", copies: [] });
  });
});

describe("AddItemModal copies", () => {
  const alien = result("Alien", "MOVIE");
  const entry = { id: "e1", ownership: "OWNED", platforms: ["DVD"], mediaItem: alien };
  let posts: { url: string; body: Record<string, unknown> }[];

  function renderAlien(respond: (url: string) => Response) {
    posts = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        posts.push({ url, body: JSON.parse(String(init.body)) });
        return respond(url);
      }),
    );
    const onAdded = vi.fn();
    render(
      <AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={onAdded} onOpenExisting={() => {}} draft={{ result: alien, copies: [] }} />,
    );
    return onAdded;
  }

  beforeEach(() => sessionStorage.clear());

  it("saves several copies with their own editions", async () => {
    renderAlien(() => Response.json({ entry }, { status: 201 }));

    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));
    fireEvent.click(screen.getByRole("button", { name: "Add another copy" }));
    const second = within(screen.getByRole("group", { name: "Copy 2" }));
    fireEvent.click(second.getByRole("button", { name: "4K UHD" }));
    fireEvent.change(second.getByLabelText(/Edition/), { target: { value: "Steelbook" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    await act(() => vi.advanceTimersByTimeAsync(400));

    expect(posts[0]!.body.copies).toEqual([copyOf("Blu-Ray"), copyOf("4K UHD", { edition: "Steelbook" })]);
  });

  it("adds another copy of a title that's already in the vault", async () => {
    const onAdded = renderAlien((url) =>
      url.endsWith("/copies")
        ? Response.json({ entry }, { status: 201 })
        : Response.json({ error: "This title is already in your vault.", entry }, { status: 409 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));

    fireEvent.click(await screen.findByRole("button", { name: "Add as another copy" }));
    await act(() => vi.advanceTimersByTimeAsync(400));

    expect(posts[1]).toEqual({
      url: "/api/catalog/e1/copies",
      body: { copies: [copyOf("Blu-Ray")], requestId: expect.any(String) },
    });
    expect(onAdded).toHaveBeenCalledWith(entry);
    expect(screen.getByRole("button", { name: "Add another" })).toBeInTheDocument();
  });

  it("sends a retry under the same id, and a changed one under another", async () => {
    renderAlien(() => {
      throw new Error("offline");
    });
    const save = async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
      await act(() => vi.advanceTimersByTimeAsync(400));
    };

    await save();
    await save();
    fireEvent.click(screen.getByRole("button", { name: "Blu-Ray" }));
    await save();

    const [first, retry, changed] = posts.map(({ body }) => body.requestId);
    expect(retry).toBe(first);
    expect(changed).not.toBe(first);
  });

  it("only offers to open a title that's on the wishlist", async () => {
    renderAlien(() =>
      Response.json({ error: "Already on your wishlist.", entry: { ...entry, ownership: "WISHLIST" } }, { status: 409 }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));

    expect(await screen.findByRole("button", { name: "Open it" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add as another copy" })).not.toBeInTheDocument();
  });
});

describe("AddItemModal comic barcodes", () => {
  it("offers a choice when several issues share a barcode", async () => {
    responses = { comic: [result("Batman #428", "COMIC"), result("Batman #429", "COMIC")] };
    render(
      <AddItemModal
        open
        onOpenChange={() => {}}
        returnFocusTo={{ current: null }}
        onAdded={() => {}}
        defaultMediaType="COMIC"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Scan barcode" }));
    fireEvent.change(screen.getByLabelText("Barcode or ISBN number"), { target: { value: "07098930430728" } });
    fireEvent.click(screen.getByRole("button", { name: "Look up" }));

    fireEvent.click(await screen.findByRole("button", { name: /Batman #429/ }));

    expect(screen.getByText("Batman #429")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add to vault" })).toBeInTheDocument();
  });
});

describe("AddItemModal scanning a book added by title", () => {
  const owned = { ...result("Monster Blood", "BOOK"), externalId: "OL1W", ownedEntryId: "entry-1" };
  const printing = { ...result("Goosebumps: Monster Blood", "BOOK"), externalId: "OL2M", knownFormat: "Hardcover" };

  function scanBook(results: UnifiedSearchResult[], primaryOwnership: OwnershipStatus = "OWNED") {
    responses = { book: results };
    render(
      <AddItemModal
        open
        onOpenChange={() => {}}
        returnFocusTo={{ current: null }}
        onAdded={() => {}}
        defaultMediaType="BOOK"
        primaryOwnership={primaryOwnership}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Scan barcode" }));
    fireEvent.change(screen.getByLabelText("Barcode or ISBN number"), { target: { value: "9780590453677" } });
  }

  function lastRequest() {
    const [url, init] = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit];
    return { url, body: JSON.parse(String(init.body)) };
  }

  it("goes straight to saving the ISBN to that book", async () => {
    scanBook([owned, printing], "WISHLIST");

    fireEvent.click(await screen.findByRole("button", { name: "Save to your copy" }));

    expect(screen.getByRole("dialog", { name: "You may already have this book" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to wishlist" })).not.toBeInTheDocument();
    expect(lastRequest()).toMatchObject({
      url: "/api/catalog/entry-1/copies",
      body: { copies: [{ barcode: "9780590453677", format: null }], matchScans: true },
    });
  });

  it("can add the scanned printing as a separate book", async () => {
    scanBook([owned, printing]);

    fireEvent.click(await screen.findByRole("button", { name: "Add as a separate book" }));

    expect(screen.queryByRole("button", { name: "Add as a separate book" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add to vault" }));
    expect(lastRequest()).toMatchObject({
      url: "/api/catalog",
      body: { externalId: "OL2M", ownership: "OWNED", copies: [{ barcode: "9780590453677", format: "Hardcover" }] },
    });
  });

  it("asks which book it is when several could match", async () => {
    scanBook([owned, printing, { ...result("Monster Blood II", "BOOK"), externalId: "OL3M" }]);

    fireEvent.click(await screen.findByRole("button", { name: /Monster Blood.*In your vault/ }));

    expect(screen.getByRole("button", { name: "Save to your copy" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add as a separate book" })).not.toBeInTheDocument();
  });
});

describe("AddItemModal formats filled in", () => {
  const NOTE = /Hardcover was filled in from its listing or barcode/;
  const saga = { ...result("Saga", "COMIC"), knownFormat: "Hardcover" };

  async function pickComic(comic: UnifiedSearchResult) {
    responses = { comic: [comic] };
    render(<AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} defaultMediaType="COMIC" />);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Saga" } });
    await act(() => vi.advanceTimersByTimeAsync(350));
    fireEvent.click(await screen.findByRole("button", { name: /Saga/ }));
  }

  it("chooses the known format, says so, and lets it be changed", async () => {
    await pickComic(saga);

    expect(screen.getByRole("button", { name: "Hardcover", pressed: true })).toBeInTheDocument();
    expect(screen.getByText(NOTE)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Trade paperback" }));

    expect(screen.getByRole("button", { name: "Trade paperback", pressed: true })).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it("chooses none when the format isn't known", async () => {
    await pickComic({ ...saga, knownFormat: undefined });

    expect(screen.getByRole("button", { name: "Hardcover", pressed: false })).toBeInTheDocument();
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });
});

describe("AddItemModal scan step", () => {
  const renderModal = () =>
    render(<AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} />);

  it("focuses the dialog, not the number field, so a phone's keyboard stays closed", async () => {
    renderModal();
    const scanButton = screen.getByRole("button", { name: "Scan barcode" });
    scanButton.focus();

    fireEvent.click(scanButton);

    await waitFor(() => expect(screen.getByRole("dialog", { name: "Scan a barcode" })).toHaveFocus());
  });

  it("isn't offered on a computer", () => {
    stubPointer(true);

    renderModal();

    expect(screen.getByLabelText("Search")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Scan barcode" })).not.toBeInTheDocument();
  });

  it("isn't suggested on a computer when a search finds nothing", async () => {
    stubPointer(true);
    responses = {};

    await search("zzzz");

    expect(await screen.findByText("Nothing in other types either. Check the spelling.")).toBeInTheDocument();
  });
});

describe("AddItemModal game barcodes", () => {
  const newEdition = { ...result("Who Wants to Be a Millionaire: New Edition", "GAME"), availablePlatforms: ["PS5", "Xbox One"] };
  const firstEdition = { ...result("Who Wants To Be A Millionaire: 1st Edition", "GAME"), availablePlatforms: ["Wii"] };

  async function scanGame(isCertain: boolean) {
    const game = { title: "Who Wants to be a Millionaire", platform: "PS5", isCertain };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ results: [firstEdition, newEdition], game })));
    render(
      <AddItemModal open onOpenChange={() => {}} returnFocusTo={{ current: null }} onAdded={() => {}} defaultMediaType="GAME" />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Scan barcode" }));
    fireEvent.change(screen.getByLabelText("Barcode or ISBN number"), { target: { value: "850024479340" } });
    fireEvent.click(screen.getByRole("button", { name: "Look up" }));
  }

  beforeEach(() => sessionStorage.clear());

  it("lists the versions when it isn't sure, and fills in the platform and barcode of the one picked", async () => {
    await scanGame(false);

    expect(await screen.findByRole("dialog", { name: "Which one is it?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /New Edition/ }));

    expect(screen.getByRole("button", { name: "PlayStation 5", pressed: true })).toBeInTheDocument();
    expect(readAddDraft()?.copies).toEqual([copyOf("PS5", { barcode: "850024479340" })]);
  });

  it("goes straight to a game it's sure of", async () => {
    await scanGame(true);

    expect(await screen.findByRole("button", { name: "Add to vault" })).toBeInTheDocument();
  });

  it("searches for the scanned title when none of them is right", async () => {
    await scanGame(false);

    fireEvent.click(await screen.findByRole("button", { name: "Search by title instead" }));

    expect(screen.getByLabelText("Search")).toHaveValue("Who Wants to be a Millionaire");
  });
});
