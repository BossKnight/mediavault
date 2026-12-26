import { beforeEach, describe, expect, it, vi } from "vitest";

const getCurrentUserId = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ getCurrentUserId }));

import { GET } from "@/app/api/catalog/[id]/credits/route";
import { prisma } from "@/lib/prisma";

const loadCredits = (id: string) =>
  GET(new Request(`http://localhost/api/catalog/${id}/credits`), { params: Promise.resolve({ id }) });

let entryId: string;

beforeEach(async () => {
  const entry = await prisma.userMediaProgress.create({
    data: {
      user: { create: { email: "collector@example.com", passwordHash: "unused" } },
      mediaItem: {
        create: {
          source: "TMDB",
          mediaType: "MOVIE",
          externalId: "1",
          title: "Alien",
          credits: {
            create: [
              { kind: "CREW", name: "Ridley Scott", role: "Director", position: 3 },
              { kind: "CAST", name: "Tom Skerritt", role: "Dallas", position: 2 },
              { kind: "CAST", name: "Sigourney Weaver", role: "Ripley", position: 1, person: { create: { imdbId: "nm244", photoPath: "/weaver.jpg" } } },
            ],
          },
        },
      },
    },
  });
  entryId = entry.id;
  getCurrentUserId.mockReset().mockResolvedValue(entry.userId);
});

describe("GET /api/catalog/[id]/credits", () => {
  it("returns cast and crew in billing order", async () => {
    const response = await loadCredits(entryId);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      credits: {
        cast: [
          { name: "Sigourney Weaver", role: "Ripley", photoUrl: "https://image.tmdb.org/t/p/w185/weaver.jpg" },
          { name: "Tom Skerritt", role: "Dallas", photoUrl: null },
        ],
        crew: [{ name: "Ridley Scott", role: "Director", photoUrl: null }],
      },
    });
  });

  it("returns 404 for an unknown entry or someone else's", async () => {
    expect((await loadCredits("missing")).status).toBe(404);

    getCurrentUserId.mockResolvedValue("someone-else");
    expect((await loadCredits(entryId)).status).toBe(404);
  });

  it("returns 401 when signed out", async () => {
    getCurrentUserId.mockResolvedValue(null);

    expect((await loadCredits(entryId)).status).toBe(401);
  });
});
