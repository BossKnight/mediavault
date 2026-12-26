import { crc32, deflateRawSync } from "node:zlib";

/** The start of a JPEG of this size: a comment longer than most headers, then its frame. */
export function jpegBytes(width: number, height: number): Buffer {
  const comment = Buffer.concat([Buffer.from([0xff, 0xfe, 0x00, 0x20]), Buffer.alloc(30)]);
  const frame = Buffer.from([0xff, 0xc0, 0x00, 0x11, 8, 0, 0, 0, 0]);
  frame.writeUInt16BE(height, 5);
  frame.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), comment, frame, Buffer.alloc(16)]);
}

/** The start of a PNG of this size. */
export function pngBytes(width: number, height: number): Buffer {
  const bytes = Buffer.alloc(32);
  bytes.write("\x89PNG\r\n\x1a\n", "latin1");
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

type Fields = Record<string, string>;
const record = (kind: string, fields: Fields) =>
  `\n  <${kind}>${Object.entries(fields).map(([name, value]) => `\n    <${name}>${value}</${name}>`).join("")}\n  </${kind}>`;

export interface ListedGame {
  name: string;
  platform: string;
  year?: number;
  otherName?: string;
  // File names of its box fronts, by region.
  fronts?: [fileName: string, region: string][];
}

/** LaunchBox's catalog as it downloads, with enough other games around these to be believed. */
export function catalogZip(games: ListedGame[], fillers = 1000, fileName = "Metadata.xml"): Uint8Array<ArrayBuffer> {
  const platform = games[0]?.platform ?? "Nintendo 64";
  const others = Array.from({ length: fillers }, (_, index) => ({ name: `Filler number ${index}`, platform }));
  const listed: ListedGame[] = [...games, ...others];
  const xml = [
    ...listed.map((game, id) =>
      record("Game", { Name: game.name, ReleaseYear: String(game.year ?? ""), DatabaseID: String(id), Platform: game.platform }),
    ),
    ...listed.flatMap(({ otherName }, id) =>
      otherName ? record("GameAlternateName", { AlternateName: otherName, DatabaseID: String(id) }) : [],
    ),
    ...listed.flatMap(({ fronts = [] }, id) =>
      fronts.flatMap(([file, region]) => [
        record("GameImage", { DatabaseID: String(id), FileName: `back-${file}`, Type: "Box - Back", Region: region }),
        record("GameImage", { DatabaseID: String(id), FileName: file, Type: "Box - Front", Region: region }),
      ]),
    ),
  ].join("");
  const content = Buffer.from(`<?xml version="1.0"?>\n<LaunchBox>${xml}\n</LaunchBox>`);
  const data = deflateRawSync(content);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(crc32(content), 14);
  header.writeUInt16LE(fileName.length, 26);
  return new Uint8Array(Buffer.concat([header, Buffer.from(fileName), data]));
}
