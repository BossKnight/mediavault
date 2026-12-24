import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { metadataCreateData, refreshMediaItem } from "@/lib/media-metadata";
import { prisma } from "@/lib/prisma";

const details = (key_issue_reasons: { name: string }[]) =>
  Response.json({
    data: {
      id: 1,
      issue_number: "121",
      series: { name: "The Amazing Spider-Man", start_year: 1963, publication_type: "regular_series" },
      creators: [{ name: "Gerry Conway", role: "Writer" }],
      key_issue_reasons,
    },
  });

beforeEach(() => vi.stubEnv("VERSEDB_API_KEY", "versedb-key"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("refreshing a comic", () => {
  it("replaces its key facts and creators instead of adding to them", async () => {
    const stored = await prisma.mediaItem.create({
      data: metadataCreateData({
        source: "VERSEDB",
        externalId: "1",
        mediaType: "COMIC",
        title: "The Amazing Spider-Man #121",
        releaseDate: null,
        coverUrl: null,
        overview: null,
        genres: [],
        creator: null,
        keyReasons: [{ category: "OTHER", description: "Outdated" }],
        creators: [{ name: "Gerry Conway", role: "Writer" }],
      }),
    });
    vi.stubGlobal("fetch", async () => details([{ name: "Death of Gwen Stacy" }]));

    const refreshed = await refreshMediaItem(stored);

    expect(refreshed?.keyReasons).toEqual([{ category: "DEATH", description: "Death of Gwen Stacy" }]);
    expect(refreshed?.comic).toMatchObject({ seriesName: "The Amazing Spider-Man", issueNumber: "121" });
    expect(await prisma.credit.count({ where: { mediaItemId: stored.id } })).toBe(1);
  });
});
