import { beforeEach, describe, expect, it, vi } from "vitest";
import { entryRow } from "@/app/api/catalog/__tests__/fake-entry";

const { findUnique, findMany, getCurrentUserId } = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findMany: vi.fn(),
  getCurrentUserId: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: { userMediaProgress: { findUnique }, gameBox: { findMany } } }));
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/[id]/boxes/route";

const get = () => GET(new Request("http://localhost"), { params: Promise.resolve({ id: "entry-1" }) });
const box = (id: string, platform: string, region: string) =>
  ({ id, platform, region, url: `https://images.launchbox-app.com/${id}.jpg`, width: 700, height: 1000, isChosen: false });

beforeEach(() => {
  const front = box("front", "PS2", "North America");
  getCurrentUserId.mockReset().mockResolvedValue("user-1");
  findUnique.mockReset().mockResolvedValue(entryRow({ mediaType: "GAME", copies: [{ format: "PS2" }], boxes: [front] }));
  findMany.mockReset().mockResolvedValue([front, box("other", "PS2", ""), box("sold", "Xbox", "Europe")]);
});

describe("GET /api/catalog/[id]/boxes", () => {
  it("lists the boxes for the platforms owned, marking the one shown", async () => {
    const { choices } = await (await get()).json();

    expect(choices).toHaveLength(1);
    expect(choices[0].platform).toBe("PS2");
    expect(choices[0].boxes).toMatchObject([
      { id: "front", region: "North America", shape: 0.7, isShown: true },
      { id: "other", region: null, isShown: false },
    ]);
  });

  it("returns 401 when signed out", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await get()).status).toBe(401);
  });

  it("returns 404 for another user's entry", async () => {
    getCurrentUserId.mockResolvedValue("user-2");

    expect((await get()).status).toBe(404);
    expect(findMany).not.toHaveBeenCalled();
  });
});
