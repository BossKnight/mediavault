const segment = (marker: number, content: string) => {
  const body = Buffer.from(content, "latin1");
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length + 2);
  return Buffer.concat([Buffer.from([0xff, marker]), length, body]);
};

/** A minimal JPEG carrying the details a phone adds, for upload tests. */
export const PHONE_JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8]),
  segment(0xe0, "JFIF\0"),
  segment(0xe1, "Exif\0\0GPSLatitude"),
  segment(0xe2, "ICC_PROFILE\0"),
  segment(0xed, "Photoshop City"),
  segment(0xfe, "Taken at home"),
  segment(0xdb, "tables"),
  segment(0xda, "scan"),
  Buffer.from([1, 2, 3, 0xff, 0xd9]),
]);
