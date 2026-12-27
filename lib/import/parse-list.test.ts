import { describe, expect, it } from "vitest";
import { parseImportList } from "./parse-list";

const copy = (format: string | null, fields = {}) => ({ format, edition: null, seasons: [], completeSeries: false, ...fields });

describe("parseImportList", () => {
  it("reads a table by its column names, in any order", () => {
    const { rows, problems } = parseImportList(
      'Type,Name,Year,Format,Edition,Check\nmovie,"Good, the Bad and the ""Ugly"", The",1966,blu ray,Remastered,yes\r\n',
      "GAME",
    );

    expect(problems).toEqual([]);
    expect(rows).toEqual([
      {
        line: 2,
        title: 'Good, the Bad and the "Ugly", The',
        mediaType: "MOVIE",
        year: 1966,
        copies: [copy("Blu-Ray", { edition: "Remastered" })],
        isUnsure: true,
      },
    ]);
  });

  it("reads one title per line, commas and all, when there's no heading", () => {
    const { rows } = parseImportList("\uFEFFAlien\n\n  The Good, the Bad and the Ugly \n", "MOVIE");

    expect(rows.map(({ line, title, mediaType, copies }) => [line, title, mediaType, copies])).toEqual([
      [1, "Alien", "MOVIE", []],
      [3, "The Good, the Bad and the Ugly", "MOVIE", []],
    ]);
  });

  it.each(["\t", ";"])("reads cells separated by %j", (delimiter) => {
    const { rows } = parseImportList(`Title${delimiter}Platform\nHalo${delimiter}xbox`, "GAME");

    expect(rows[0]).toMatchObject({ title: "Halo", copies: [copy("Xbox")] });
  });

  it("uses one spelling for each format and platform", () => {
    const { rows } = parseImportList("Title,Type,Format\nA,Movie,4K\nB,Movie,Blu-ray + DVD\nC,Game,PlayStation 2", "MOVIE");

    expect(rows.map(({ copies }) => copies.map(({ format }) => format))).toEqual([["4K UHD"], ["Blu-Ray", "DVD"], ["PS2"]]);
  });

  it("reads seasons for TV shows only", () => {
    const { rows } = parseImportList('Title,Type,Seasons\nA,TV,"1-3, 5"\nB,TV,all\nC,Movie,2', "MOVIE");

    expect(rows.map(({ copies }) => copies)).toEqual([
      [copy(null, { seasons: [1, 2, 3, 5] })],
      [copy(null, { completeSeries: true })],
      [],
    ]);
  });

  it("names the lines it can't use", () => {
    const { rows, problems } = parseImportList("Title,Type\nAlien,Movei\n,Movie\nHeat,Movie", "MOVIE");

    expect(rows.map(({ title }) => title)).toEqual(["Heat"]);
    expect(problems.map(({ line }) => line)).toEqual([2, 3]);
  });

  it("names seasons and years it can't read instead of dropping them", () => {
    const { rows, problems } = parseImportList(
      "Title,Type,Seasons,Year\nLost,TV,3-1,2004\nHeroes,TV,1,c2006\nFringe,TV,S1-S2,2008.0\nHeat,Movie,x,1995",
      "TV",
    );

    expect(rows.map(({ title, year }) => [title, year])).toEqual([["Fringe", 2008], ["Heat", 1995]]);
    expect(problems.map(({ line, message }) => [line, message.split("”")[0]])).toEqual([[2, "“3-1"], [3, "“c2006"]]);
  });

  it.each([
    ["at the end", '"Lost,2004\nHeroes,2006\nFringe,2008'],
    ["before another quoted title", '"Lost,2004\n"Heroes",2006\nFringe,2008'],
  ])("loses only the line whose quote never closes, %s", (_, lines) => {
    const { rows, problems } = parseImportList(`Title,Year\n${lines}`, "TV");

    expect(rows.map(({ line, title }) => [line, title])).toEqual([[3, "Heroes"], [4, "Fringe"]]);
    expect(problems.map(({ line }) => line)).toEqual([2]);
  });

  it("keeps quoted cells that span lines", () => {
    const { rows, problems } = parseImportList('Title,Year\n"The\nThing",1982\nHeat,1995', "MOVIE");

    expect(rows.map(({ line, year }) => [line, year])).toEqual([[2, 1982], [4, 1995]]);
    expect(problems).toEqual([]);
  });

  it("finds nothing in an empty list", () => {
    expect(parseImportList(" \n ", "MOVIE")).toEqual({ rows: [], problems: [] });
  });
});

describe("manga in a list", () => {
  it("reads volumes from their column", () => {
    const { rows } = parseImportList("Title,Type,Volumes,Format\nNaruto,Manga,\"1-3, 72\",Paperback", "MOVIE");
    expect(rows).toMatchObject([
      { title: "Naruto", mediaType: "MANGA", copies: [{ format: "Paperback", volumes: [1, 2, 3, 72] }] },
    ]);
  });

  it("reads one volume a line, without a heading", () => {
    const { rows } = parseImportList("Naruto, Vol. 1\nNaruto, Vol. 2\nAkira", "MANGA");
    expect(rows.map(({ title }) => title)).toEqual(["Naruto", "Naruto", "Akira"]);
    expect(rows.map(({ copies }) => copies[0]?.volumes)).toEqual([[1], [2], undefined]);
  });

  it("asks for volumes it can't read to be corrected", () => {
    const { rows, problems } = parseImportList("Title,Volumes\nNaruto,most of them", "MANGA");
    expect(rows).toEqual([]);
    expect(problems[0]?.message).toContain("Write it like 1-12, 14");
  });
});
