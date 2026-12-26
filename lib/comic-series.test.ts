import { describe, expect, it } from "vitest";
import { groupComicSeries, readComicSeries } from "@/lib/comic-series";

const comic = (title: string, seriesName = title, creator: string | null = null) => ({
  title,
  creator,
  comic: { seriesName, seriesStartYear: null, issueOrder: null },
});

describe("readComicSeries", () => {
  it.each([
    [comic("Haunted Mask", undefined, "Robert Lawrence Stine"), 1],
    [comic("Monster Blood (Goosebumps Graphic Novel #2)", undefined, "R. L. Stine"), 2],
    [comic("Stay Out of the Basement (Goosebumps Graphic Novel #3)"), 3],
    [comic("Say Cheese and Die: Goosebumps Graphic Novel, Book 4"), 4],
  ])("groups the Goosebumps graphic novels in order", (item, issueOrder) => {
    expect(readComicSeries(item)).toEqual({ name: "Goosebumps Graphic Novels", startYear: null, issueOrder });
  });

  it("leaves another writer's Haunted Mask alone", () => {
    expect(readComicSeries(comic("Haunted Mask", undefined, "Someone Else"))?.name).toBe("Haunted Mask");
  });

  it("reads the year of a typed series, and an empty one as no series", () => {
    const item = comic("Annual #1");

    expect(readComicSeries(item, "Batman (2016)")).toMatchObject({ name: "Batman", startYear: 2016 });
    expect(readComicSeries(item, "2000 AD")).toMatchObject({ name: "2000 AD", startYear: null });
    expect(readComicSeries(item, "")).toBeNull();
  });

  it("has no series for a comic added by hand until one is typed", () => {
    const item = { title: "Zine", creator: null, comic: null };

    expect(readComicSeries(item)).toBeNull();
    expect(readComicSeries(item, "Zines")?.name).toBe("Zines");
  });
});

describe("groupComicSeries", () => {
  const series = (name: string, startYear: number | null) => ({ name, startYear, issueOrder: 1 });
  const names = (list: ReturnType<typeof series>[]) =>
    [...groupComicSeries(list.map((item, index) => ({ id: String(index), series: item }))).values()].map(({ name }) => name);

  it("adds the year only to a name with several runs", () => {
    expect(names([series("Batman", 1940), series("Batman", 2016), series("Saga", 2012)])).toEqual([
      "Batman (1940)",
      "Batman (2016)",
      "Saga",
    ]);
  });

  it("joins spellings of one name, with or without the year", () => {
    expect(names([series("The Last Ronin", 2022), series("last ronin", null)])).toEqual(["The Last Ronin", "The Last Ronin"]);
  });

  it("leaves out comics with no series", () => {
    expect(groupComicSeries([{ id: "a", series: null }]).size).toBe(0);
  });
});
