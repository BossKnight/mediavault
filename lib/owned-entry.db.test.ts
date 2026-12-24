import { beforeEach, describe, expect, it } from "vitest";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { prisma } from "@/lib/prisma";

let entryId: string;
let userId: string;

beforeEach(async () => {
  const entry = await prisma.userMediaProgress.create({
    data: {
      user: { create: { email: "collector@example.com", passwordHash: "unused" } },
      mediaItem: { create: { source: "TMDB", mediaType: "MOVIE", externalId: "1", title: "Alien" } },
    },
  });
  entryId = entry.id;
  userId = entry.userId;
});

describe("loadOwnedEntry", () => {
  it("loads the user's own entry with its title", async () => {
    const entry = await loadOwnedEntry(entryId, userId);

    expect(entry?.mediaItem.title).toBe("Alien");
  });

  it("finds nothing for another user or an unknown id", async () => {
    expect(await loadOwnedEntry(entryId, "someone-else")).toBeNull();
    expect(await loadOwnedEntry("missing", userId)).toBeNull();
  });
});
