import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchMedia } from "@/lib/external-apis";

const SECOND_TRY_AFTER_MS = 4000;
const LIMIT_MS = 10_000;

type Answer = { afterMs: number; status?: number; title?: string } | "never";

/** Plays back one answer per request, stopping when the request is cancelled. */
function answerInTurn(answers: Answer[]) {
  const send = vi.fn((_url: string | URL, init?: RequestInit) => {
    const answer = answers[send.mock.calls.length - 1];
    return new Promise<Response>((resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      if (!answer || answer === "never") return;
      const { afterMs, status = 200, title } = answer;
      const body = { docs: [{ key: "/works/OL1W", title }] };
      setTimeout(() => resolve(Response.json(body, { status })), afterMs);
    });
  });
  vi.stubGlobal("fetch", send);
  return send;
}

/** Starts a search and records how it ends, so that a failure isn't reported as unhandled. */
function startSearch() {
  const onEnd = vi.fn();
  void searchMedia("Dune", "BOOK").then(
    ([book]) => onEnd(book?.title),
    (error: Error) => onEnd(error.name),
  );
  return onEnd;
}

beforeEach(() => {
  vi.useFakeTimers();
  // AbortSignal.timeout runs on the real clock, so this one runs on the mocked clock.
  vi.spyOn(AbortSignal, "timeout").mockImplementation((delay) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException("The request timed out", "TimeoutError")), delay);
    return controller.signal;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a book search Open Library is slow to answer", () => {
  it("asks once when the answer comes in time", async () => {
    const send = answerInTurn([{ afterMs: SECOND_TRY_AFTER_MS - 1, title: "First" }]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(LIMIT_MS);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("First");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("uses the second try when the first hangs, and doesn't let Next join the two", async () => {
    const send = answerInTurn(["never", { afterMs: 500, title: "Second" }]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_AFTER_MS + 500);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("Second");
    expect(send.mock.calls[1]?.[1]).toMatchObject({ cache: "no-store" });
  });

  it("still uses the first try when it answers before the second", async () => {
    answerInTurn([{ afterMs: SECOND_TRY_AFTER_MS + 500, title: "First" }, { afterMs: 2000, title: "Second" }]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_AFTER_MS + 500);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("First");
  });

  it("waits for the first try when the second is refused", async () => {
    answerInTurn([{ afterMs: SECOND_TRY_AFTER_MS + 2000, title: "First" }, { afterMs: 100, status: 429 }]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(SECOND_TRY_AFTER_MS + 2000);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("First");
  });

  it("gives up after ten seconds in all when both tries hang", async () => {
    answerInTurn(["never", "never"]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(LIMIT_MS - 1);
    expect(onEnd).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("TimeoutError");
  });

  it("doesn't ask again after an error", async () => {
    const send = answerInTurn([{ afterMs: 100, status: 503 }]);

    const onEnd = startSearch();
    await vi.advanceTimersByTimeAsync(LIMIT_MS);

    expect(onEnd).toHaveBeenCalledExactlyOnceWith("OpenLibraryApiError");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
