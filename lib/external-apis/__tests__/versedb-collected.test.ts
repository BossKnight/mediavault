import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withCollectedPeople } from "@/lib/external-apis/versedb-collected";
import { normalizeVerseDbDetails } from "@/lib/external-apis/versedb-normalize";
import type { VerseDbIssueDetails } from "@/lib/external-apis/types";

const series = { name: "Spawn Compendium", publication_type: "collected_edition", cached_issues_count: 2 };
const compendium: VerseDbIssueDetails = {
  id: 1,
  issue_number: "1",
  name: "Volume 1",
  series,
  creators: [{ name: "Todd McFarlane", role: "Writer" }],
  characters: [{ name: "Batman" }, { name: "Spawn" }],
  collects: [{ id: 11 }, { id: 12 }],
};
const issues: Record<string, Partial<VerseDbIssueDetails>> = {
  "11": {
    characters: [{ name: "Spawn" }],
    creators: [{ name: "Todd McFarlane", role: "Penciller" }, { name: "Someone Else", role: "Writer" }],
  },
  "12": {
    characters: [{ name: "Spawn" }, { name: "Wanda" }],
    creators: [{ name: "Tom Orzechowski", role: "Letterer" }, { name: "Todd McFarlane", role: "Penciller" }],
  },
};
let status: number;

beforeEach(() => {
  status = 200;
  vi.stubEnv("VERSEDB_API_KEY", "test");
  vi.stubGlobal("fetch", async (url: URL) => {
    const id = url.pathname.split("/").at(-1)!;
    return Response.json({ data: { id: Number(id), series: { name: "Spawn" }, ...issues[id] } }, { status });
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("withCollectedPeople", () => {
  it("ranks characters and fills missing jobs from the issues collected", async () => {
    const title = await withCollectedPeople(normalizeVerseDbDetails(compendium));

    expect(title.publication).toMatchObject({ characters: ["Spawn", "Wanda", "Batman"], storyTitle: null, imprint: "" });
    expect(title.creators).toEqual([
      { name: "Todd McFarlane", role: "Writer, Penciller" },
      { name: "Tom Orzechowski", role: "Letterer" },
    ]);
  });

  it("asks for nothing more when a title collects no issues", async () => {
    status = 500;
    const single = normalizeVerseDbDetails({ ...compendium, collects: [], name: "Questions" });

    const title = await withCollectedPeople(single);

    expect(title.publication).toMatchObject({ characters: ["Spawn", "Batman"], storyTitle: "Questions" });
  });

  it("fails when the issues can't be read, so nothing incomplete is stored", async () => {
    status = 429;

    await expect(withCollectedPeople(normalizeVerseDbDetails(compendium))).rejects.toThrow("request limit");
  });
});
