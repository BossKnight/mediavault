import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fillComicPeople } from "@/lib/comic-people";
import { prisma } from "@/lib/prisma";

let status: number;
let asked: number;
const details = {
  id: 9,
  issue_number: "300",
  name: "Venom",
  series: { name: "The Amazing Spider-Man", publication_type: "regular_series" },
  characters: [{ name: "Aunt May" }, { name: "Venom" }],
  creators: [{ name: "Todd McFarlane", role: "Penciller" }],
};

async function addComic(imprint: string | null = null) {
  const user = await prisma.user.create({ data: { email: "collector@example.com", passwordHash: "unused" } });
  const item = await prisma.mediaItem.create({
    data: {
      source: "VERSEDB",
      mediaType: "COMIC",
      externalId: "9",
      title: "The Amazing Spider-Man #300",
      overview: "My own plot.",
      comic: { create: { seriesName: "The Amazing Spider-Man", issueNumber: "300", characters: ["Carnage"], imprint } },
      credits: { create: { kind: "CREW", name: "Old Name", role: "Writer", position: 0 } },
      progress: { create: { userId: user.id } },
    },
  });
  return item.id;
}

const stored = (id: string) =>
  prisma.mediaItem.findUniqueOrThrow({ where: { id }, include: { comic: true, credits: true } });

beforeEach(() => {
  status = 200;
  asked = 0;
  vi.stubEnv("VERSEDB_API_KEY", "test");
  vi.stubGlobal("fetch", async (url: URL) => {
    asked += 1;
    return Response.json({ data: url.pathname.endsWith("/variants") ? [] : details }, { status });
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fillComicPeople", () => {
  it("fills characters, story title and creators once, and leaves the plot alone", async () => {
    const id = await addComic();

    expect(await fillComicPeople()).toBe(1);

    const item = await stored(id);
    expect(item.comic).toMatchObject({ characters: ["Venom", "Aunt May"], storyTitle: "Venom", imprint: "" });
    expect(item.credits).toMatchObject([{ name: "Todd McFarlane", role: "Penciller", position: 0 }]);
    expect(item.overview).toBe("My own plot.");
    expect(await fillComicPeople()).toBe(0);
  });

  it("asks again later when VerseDB's limit is used up", async () => {
    const id = await addComic();
    status = 429;

    expect(await fillComicPeople()).toBe(0);

    expect((await stored(id)).comic).toMatchObject({ characters: ["Carnage"], imprint: null });
  });

  it("keeps what's stored for a title VerseDB no longer has, and doesn't ask again", async () => {
    const id = await addComic();
    status = 404;

    expect(await fillComicPeople()).toBe(1);

    const item = await stored(id);
    expect(item.comic).toMatchObject({ characters: ["Carnage"], imprint: "" });
    expect(item.credits).toHaveLength(1);
    asked = 0;
    await fillComicPeople();
    expect(asked).toBe(0);
  });
});
