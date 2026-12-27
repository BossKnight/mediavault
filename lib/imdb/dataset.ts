import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";

const DATASETS_URL = "https://datasets.imdbws.com";
const NEWLINE = 10;
const TAB = 9;
const UNZIP_CHUNK_BYTES = 256 * 1024;

export type DatasetFile = "title.ratings" | "title.principals" | "name.basics";

/**
 * Reads one of IMDb's daily files and calls `onRow` with the columns of each
 * row whose first column is in `ids`. The biggest file is several GB of text,
 * so it's streamed, and only the wanted rows are ever turned into strings.
 */
export async function readDatasetRows(
  file: DatasetFile,
  ids: ReadonlySet<string>,
  onRow: (columns: string[]) => void,
): Promise<void> {
  // Next would otherwise try to keep the file in its fetch cache.
  const response = await fetch(`${DATASETS_URL}/${file}.tsv.gz`, { cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error(`IMDb's ${file} file failed to download with status ${response.status}`);
  }

  const unzipped = createGunzip({ chunkSize: UNZIP_CHUNK_BYTES });
  const download = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
  // pipe() doesn't pass errors on: without this, a dropped download hangs.
  download.on("error", (error) => unzipped.destroy(error));
  download.pipe(unzipped);

  let remainder: Buffer = Buffer.alloc(0);
  for await (const chunk of unzipped as AsyncIterable<Buffer>) {
    const buffer = remainder.length > 0 ? Buffer.concat([remainder, chunk]) : chunk;
    remainder = buffer.subarray(readLines(buffer, ids, onRow));
  }
}

/** Handles every complete line in `buffer` and returns where the last one ends. */
function readLines(buffer: Buffer, ids: ReadonlySet<string>, onRow: (columns: string[]) => void): number {
  let start = 0;
  let end = buffer.indexOf(NEWLINE, start);
  while (end !== -1) {
    // Ids are plain ASCII, so only the rows that are wanted need the slower UTF-8 decoding.
    const id = buffer.toString("latin1", start, buffer.indexOf(TAB, start));
    if (ids.has(id)) onRow(buffer.toString("utf8", start, end).split("\t"));
    start = end + 1;
    end = buffer.indexOf(NEWLINE, start);
  }
  return start;
}
