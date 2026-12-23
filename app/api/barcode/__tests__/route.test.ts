import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId, consumeRateLimit, lookupIsbn, searchMedia } = vi.hoisted(() => ({
  getCurrentUserId: vi.fn(),
  consumeRateLimit: vi.fn(),
  lookupIsbn: vi.fn(),
  searchMedia: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  consumeRateLimit,
}));
vi.mock("@/lib/external-apis/openlibrary", () => ({ lookupIsbn }));
vi.mock("@/lib/external-apis", () => ({ searchMedia }));

import { GET } from "@/app/api/barcode/route";
import { RATE_LIMITS } from "@/lib/rate-limit";

const isbnRequest = () => new Request("http://localhost/api/barcode?code=9780261103573&type=book");
const upcRequest = (type = "movie") =>
  new Request(`http://localhost/api/barcode?code=025192354625&type=${type}`);
const upcFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  consumeRateLimit.mockReset().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  lookupIsbn.mockReset().mockResolvedValue(null);
  searchMedia.mockReset().mockResolvedValue([]);
  upcFetch.mockReset();
  vi.stubGlobal("fetch", upcFetch);
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/barcode rate limiting", () => {
  it("counts books apart from discs and games, per signed-in user", async () => {
    upcFetch.mockResolvedValue(Response.json({ items: [] }));

    await GET(isbnRequest());
    await GET(upcRequest());

    expect(consumeRateLimit.mock.calls).toEqual([
      ["isbn:user-1", RATE_LIMITS.isbn],
      ["barcode:user-1", RATE_LIMITS.barcode],
    ]);
  });

  it("does not count a request it can't look up", async () => {
    const response = await GET(upcRequest("unknown"));

    expect(response.status).toBe(400);
    expect(consumeRateLimit).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After once the user is over the limit, before any lookup", async () => {
    consumeRateLimit.mockResolvedValue({ allowed: false, retryAfterSeconds: 900 });

    const response = await GET(isbnRequest());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("900");
    expect(lookupIsbn).not.toHaveBeenCalled();
  });

  it("checks auth before spending any rate limit", async () => {
    getCurrentUserId.mockResolvedValue(null);

    const response = await GET(isbnRequest());

    expect(response.status).toBe(401);
    expect(consumeRateLimit).not.toHaveBeenCalled();
  });
});

describe("GET /api/barcode disc and game lookups", () => {
  it("searches for the product's name in the chosen type", async () => {
    upcFetch.mockResolvedValue(Response.json({ items: [{ title: "Alien" }] }));
    searchMedia.mockResolvedValue([{ title: "Alien" }]);

    const response = await GET(upcRequest());

    expect(searchMedia).toHaveBeenCalledWith("Alien", "MOVIE");
    expect(await response.json()).toEqual({ results: [{ title: "Alien" }] });
  });

  it.each([
    ["daily", "0", /run out for today/],
    ["per-minute", "57", /Wait a minute/],
  ])("explains when UPCitemdb's %s limit is hit", async (_limit, remaining, message) => {
    upcFetch.mockResolvedValue(
      new Response("{}", { status: 429, headers: { "X-RateLimit-Remaining": remaining } }),
    );

    const response = await GET(upcRequest());

    expect(response.status).toBe(429);
    expect((await response.json()).error).toMatch(message);
  });

  it("returns 502 when UPCitemdb is down", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    upcFetch.mockResolvedValue(new Response("", { status: 500 }));

    const response = await GET(upcRequest());

    expect(response.status).toBe(502);
  });
});
