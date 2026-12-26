import { pipeline, Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";

// Every game and image LaunchBox's volunteers have catalogued, rebuilt daily. About 110 MB, 530 MB unzipped.
const CATALOG_URL = "https://gamesdb.launchbox-app.com/Metadata.zip";
const CATALOG_FILE = "Metadata.xml";
const INFLATE_CHUNK_BYTES = 1024 * 1024;

const ZIP_ENTRY_SIGNATURE = 0x04034b50;
const ZIP_ENTRY_HEADER_BYTES = 30;
const DEFLATED = 8;

// A real catalog lists tens of thousands. Far fewer means its layout changed.
const FEWEST_GAMES = 1000;

export interface BoxFront {
  url: string;
  region: string;
}

export interface CatalogGame {
  name: string;
  otherNames: string[];
  platform: string;
  year: number | null;
  fronts: BoxFront[];
}

/** Every game on these platforms (by LaunchBox's names for them), with its box fronts. */
export async function readBoxCatalog(platforms: ReadonlySet<string>): Promise<CatalogGame[]> {
  // Next would otherwise try to keep the file in its fetch cache.
  const response = await fetch(CATALOG_URL, { cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error(`LaunchBox's catalog failed to download with status ${response.status}`);
  }
  const download = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]);
  const games = new Map<string, CatalogGame>();
  for await (const [kind, record] of readRecords(unzipFirstFile(download))) addRecord(games, platforms, kind, record);
  if (games.size < FEWEST_GAMES) throw new Error(`LaunchBox's catalog listed only ${games.size} games`);
  return [...games.values()];
}

/** The zip's first file. The rest of the download is dropped, so the zip's index at its end isn't needed. */
async function* unzipFirstFile(download: Readable): AsyncGenerator<Buffer> {
  const chunks = download[Symbol.asyncIterator]() as AsyncIterator<Buffer>;
  let start: Buffer = Buffer.alloc(0);
  const readUpTo = async (length: number) => {
    while (start.length < length) {
      const next = await chunks.next();
      if (next.done) throw new Error("LaunchBox's catalog ended early");
      start = Buffer.concat([start, next.value]);
    }
  };

  await readUpTo(ZIP_ENTRY_HEADER_BYTES);
  const nameEnd = ZIP_ENTRY_HEADER_BYTES + start.readUInt16LE(26);
  const dataStart = nameEnd + start.readUInt16LE(28);
  await readUpTo(dataStart);
  const isExpected =
    start.readUInt32LE(0) === ZIP_ENTRY_SIGNATURE &&
    start.readUInt16LE(8) === DEFLATED &&
    start.toString("utf8", ZIP_ENTRY_HEADER_BYTES, nameEnd) === CATALOG_FILE;
  if (!isExpected) throw new Error(`LaunchBox's catalog doesn't start with ${CATALOG_FILE}`);

  async function* compressedData() {
    yield start.subarray(dataStart);
    for (let next = await chunks.next(); !next.done; next = await chunks.next()) yield next.value;
  }
  const inflater = createInflateRaw({ chunkSize: INFLATE_CHUNK_BYTES });
  // Reading the inflater reports any error, and its end closes the download early on purpose.
  pipeline(compressedData, inflater, () => download.destroy());
  yield* inflater as AsyncIterable<Buffer>;
}

type RecordKind = "Game" | "GameAlternateName" | "GameImage";
const RECORD_KINDS: readonly string[] = ["Game", "GameAlternateName", "GameImage"] satisfies RecordKind[];
// Records are indented by two spaces, and their fields by four.
const RECORD_START = "\n  <";
const RECORD_END = "\n  </";

/** Each record's kind and text, without holding more than one piece of the file at a time. */
async function* readRecords(file: AsyncIterable<Buffer>): AsyncGenerator<[RecordKind, string]> {
  const decoder = new TextDecoder();
  let text = "";
  for await (const chunk of file) {
    text += decoder.decode(chunk, { stream: true });
    let position = 0;
    for (;;) {
      const start = text.indexOf(RECORD_START, position);
      const end = start === -1 ? -1 : text.indexOf(RECORD_END, start);
      if (end === -1) break;
      const kind = text.slice(start + RECORD_START.length, text.indexOf(">", start));
      if (RECORD_KINDS.includes(kind)) yield [kind as RecordKind, text.slice(start, end)];
      position = end + RECORD_END.length;
    }
    text = text.slice(position);
  }
}

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&amp;": "&" };

function readField(record: string, field: string): string {
  const tag = `\n    <${field}>`;
  const start = record.indexOf(tag);
  if (start === -1) return "";
  const value = record.slice(start + tag.length, record.indexOf(`</${field}>`, start));
  return value.replace(/&(?:lt|gt|quot|apos|amp);/g, (entity) => ENTITIES[entity] ?? entity);
}

/** Games come before their other names and images in the file. */
function addRecord(
  games: Map<string, CatalogGame>,
  platforms: ReadonlySet<string>,
  kind: RecordKind,
  record: string,
): void {
  if (kind === "GameImage" && !record.includes("<Type>Box - Front</Type>")) return;
  const id = readField(record, "DatabaseID");
  if (kind === "Game") {
    const platform = readField(record, "Platform");
    if (!platforms.has(platform)) return;
    const year = Number((readField(record, "ReleaseDate") || readField(record, "ReleaseYear")).slice(0, 4));
    games.set(id, { name: readField(record, "Name"), otherNames: [], platform, year: year || null, fronts: [] });
    return;
  }
  const game = games.get(id);
  if (!game) return;
  if (kind === "GameAlternateName") game.otherNames.push(readField(record, "AlternateName"));
  else game.fronts.push({ url: imageUrl(readField(record, "FileName")), region: readField(record, "Region") });
}

/** Newer uploads are kept on another host, and their names say so. */
function imageUrl(fileName: string): string {
  const host = fileName.startsWith("r2_") ? "gamesdb-images.launchbox-app.com" : "images.launchbox-app.com";
  return `https://${host}/${encodeURIComponent(fileName)}`;
}
