// Providers offer each cover in several sizes, named in its address. These are
// the largest worth asking for: next/image then cuts one down to each screen.
const LARGER_SIZES: [pattern: RegExp, replacement: string][] = [
  [/^(https:\/\/image\.tmdb\.org\/t\/p\/)w\d+\//, "$1w780/"],
  [/^(https:\/\/covers\.openlibrary\.org\/.+)-[SM]\.jpg$/, "$1-L.jpg"],
  // Google draws a turned-up page corner over the cover unless this goes.
  [/^(https:\/\/books\.google\.com\/.+)&edge=curl/, "$1"],
];

/** The best version of a provider's cover. Also improves addresses saved before larger ones were used. */
export function bestCoverUrl(url: string | null): string | null {
  if (!url) return null;
  return LARGER_SIZES.reduce((best, [pattern, replacement]) => best.replace(pattern, replacement), url);
}
