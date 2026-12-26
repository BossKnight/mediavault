const JPEG_START = 0xffd8;
const PNG_START = 0x89504e47;
const PNG_SIZE_OFFSET = 16;

// Enough for the headers, color profile and embedded previews before the size.
const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 15_000;

export interface ImageSize {
  width: number;
  height: number;
}

/** The frame headers that hold a JPEG's size. The other markers in the range are tables. */
const isFrameHeader = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

function readJpegSize(bytes: Buffer): ImageSize | null {
  let offset = 2;
  while (offset + 9 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1]!;
    if (isFrameHeader(marker)) return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    // A marker can have extra 0xff bytes in front of it.
    offset += marker === 0xff ? 1 : 2 + bytes.readUInt16BE(offset + 2);
  }
  return null;
}

/** A JPEG's or PNG's size, from its first bytes. Null when they don't reach that far, or it's another format. */
export function readImageSize(bytes: Buffer): ImageSize | null {
  if (bytes.length < PNG_SIZE_OFFSET + 8) return null;
  if (bytes.readUInt32BE(0) === PNG_START) {
    return { width: bytes.readUInt32BE(PNG_SIZE_OFFSET), height: bytes.readUInt32BE(PNG_SIZE_OFFSET + 4) };
  }
  return bytes.readUInt16BE(0) === JPEG_START ? readJpegSize(bytes) : null;
}

/** Downloads only as much of an image as it takes to learn its size. Null when that can't be read. */
export async function fetchImageSize(url: string): Promise<ImageSize | null> {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    return null;
  }
  let bytes: Buffer = Buffer.alloc(0);
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    bytes = Buffer.concat([bytes, chunk]);
    const size = readImageSize(bytes);
    // Leaving the loop cancels the rest of the download.
    if (size) return size;
    if (bytes.length > MAX_BYTES) break;
  }
  return null;
}
