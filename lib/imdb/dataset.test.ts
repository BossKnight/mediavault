import { gzipSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readDatasetRows } from "@/lib/imdb/dataset";

async function readRows(body: BodyInit | null, ids: string[], status = 200) {
  vi.stubGlobal("fetch", async () => new Response(body, { status }));
  const rows: string[][] = [];
  await readDatasetRows("title.ratings", new Set(ids), (columns) => rows.push(columns));
  return rows;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readDatasetRows", () => {
  it("returns only the wanted rows, with accents intact", async () => {
    const file = gzipSync("nconst\tprimaryName\nnm1\tPenélope Cruz\nnm10\tSomeone\nnm2\tBong Joon Ho\n");

    expect(await readRows(file, ["nm1", "nm2"])).toEqual([
      ["nm1", "Penélope Cruz"],
      ["nm2", "Bong Joon Ho"],
    ]);
  });

  it("reads rows split across chunks of a large file", async () => {
    const lines = Array.from({ length: 60_000 }, (_, index) => `tt${index}\t7.5\t${index}`);

    const rows = await readRows(gzipSync(`${lines.join("\n")}\n`), lines.map((line) => line.split("\t")[0] ?? ""));

    expect(rows).toHaveLength(lines.length);
    expect(rows.map((columns) => columns.join("\t"))).toEqual(lines);
  });

  it("fails on a download that stops partway", async () => {
    const file = gzipSync("tt1\t7.5\t10\n".repeat(1000));

    await expect(readRows(file.subarray(0, file.length - 10), ["tt1"])).rejects.toThrow();
  });

  it("fails when IMDb answers with an error", async () => {
    await expect(readRows("Forbidden", ["tt1"], 403)).rejects.toThrow("status 403");
  });
});
