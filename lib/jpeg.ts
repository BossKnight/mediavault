const START_OF_IMAGE = 0xffd8;
const START_OF_SCAN = 0xda;
const COMMENT = 0xfe;
// APP0 (JFIF), APP2 (color profile) and APP14 (Adobe color) affect how the
// picture looks. The other APP segments hold details such as where and when it was taken.
const FIRST_APP = 0xe0;
const LAST_APP = 0xef;
const KEPT_APPS = [0xe0, 0xe2, 0xee];

const isMetadata = (marker: number) =>
  marker === COMMENT || (marker >= FIRST_APP && marker <= LAST_APP && !KEPT_APPS.includes(marker));

/** A JPEG without its location, camera details or comments, or null when the bytes aren't a JPEG. */
export function removeJpegMetadata(bytes: Buffer): Buffer | null {
  if (bytes.length < 4 || bytes.readUInt16BE(0) !== START_OF_IMAGE) return null;

  const kept = [bytes.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    // The picture itself follows, with no more headers.
    if (marker === START_OF_SCAN) return Buffer.concat([...kept, bytes.subarray(offset)]);
    const end = offset + 2 + bytes.readUInt16BE(offset + 2);
    if (!isMetadata(marker)) kept.push(bytes.subarray(offset, end));
    offset = end;
  }
  return null;
}
