import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUserId, checkOwnership } = vi.hoisted(() => ({ getCurrentUserId: vi.fn(), checkOwnership: vi.fn() }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));
vi.mock("@/lib/ownership-check", () => ({ checkOwnership }));

import { GET } from "@/app/api/barcode/ownership/route";
import { BarcodeRefusal } from "@/lib/find-barcode";

const check = (code: string, type: string) =>
  GET(new Request(`http://localhost/api/barcode/ownership?${new URLSearchParams({ code, type })}`));

beforeEach(() => {
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  checkOwnership.mockReset().mockResolvedValue({ verdict: "missing", scanned: "Alien", titles: [], wanted: [] });
});

describe("GET /api/barcode/ownership", () => {
  it("answers for the signed-in user", async () => {
    const response = await check("0251 9235 4625", "MOVIE");

    expect(await response.json()).toMatchObject({ verdict: "missing" });
    expect(checkOwnership).toHaveBeenCalledWith("user-1", "025192354625", "MOVIE");
  });

  it.each([
    ["an unknown type", "025192354625", "VINYL"],
    ["an incomplete barcode", "0251923", "MOVIE"],
    ["a wrong check digit", "025192354620", "MOVIE"],
    ["a book's barcode for a movie", "9780261103573", "MOVIE"],
  ])("refuses %s before spending a lookup", async (_case, code, type) => {
    expect((await check(code, type)).status).toBe(400);
    expect(checkOwnership).not.toHaveBeenCalled();
  });

  it("refuses signed-out users", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await check("025192354625", "MOVIE")).status).toBe(401);
  });

  it("passes on a used-up limit", async () => {
    checkOwnership.mockRejectedValue(new BarcodeRefusal("Run out for today.", 429, 60));

    const response = await check("025192354625", "MOVIE");

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(await response.json()).toEqual({ error: "Run out for today." });
  });
});
