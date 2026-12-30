import type { ImageLoader } from "next/image";

// Providers offer each cover in several sizes, named in its address. These are
// the largest worth asking for.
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

interface SizedProvider {
  address: RegExp;
  // From narrowest to widest. `width` is how many pixels of it a frame shows.
  sizes: { width: number; replacement: string }[];
}

// RAWG has only the widths 420, 640 and 1280 ready for every game; others can
// fail. Its art is wide, and an upright frame shows under half of it.
const SIZED_PROVIDERS: SizedProvider[] = [
  {
    address: /^(https:\/\/image\.tmdb\.org\/t\/p\/)w\d+\//,
    sizes: [154, 342, 500, 780].map((width) => ({ width, replacement: `$1w${width}/` })),
  },
  {
    address: /^(https:\/\/media\.rawg\.io\/media\/)(?!resize\/|crop\/)/,
    sizes: [
      { width: 178, replacement: "$1resize/420/-/" },
      { width: 270, replacement: "$1resize/640/-/" },
      { width: 540, replacement: "$1resize/1280/-/" },
    ],
  },
  {
    address: /^(https:\/\/covers\.openlibrary\.org\/.+)-[SML]\.jpg$/,
    sizes: [
      { width: 180, replacement: "$1-M.jpg" },
      { width: 500, replacement: "$1-L.jpg" },
    ],
  },
  {
    address: /^(https:\/\/images\.igdb\.com\/igdb\/image\/upload\/)t_\w+\//,
    sizes: [
      { width: 264, replacement: "$1t_cover_big/" },
      { width: 528, replacement: "$1t_cover_big_2x/" },
      { width: 810, replacement: "$1t_1080p/" },
    ],
  },
];

// These load straight from the provider even when an address has no known sizes.
const DIRECT_ADDRESS = /^https:\/\/(?:image\.tmdb\.org|media\.rawg\.io|covers\.openlibrary\.org|images\.igdb\.com)\//;

const BACKDROP_WIDTHS = [300, 780, 1280];

/** TMDB has backdrops at other widths than its covers. */
export const backdropLoader: ImageLoader = ({ src, width }) => {
  const size = BACKDROP_WIDTHS.find((candidate) => candidate >= width) ?? BACKDROP_WIDTHS.at(-1);
  return src.replace(/\/t\/p\/w\d+\//, `/t/p/w${size}/`);
};

// LaunchBox only has its scans at full size, up to 11 MB. One size for every
// place a box shows costs one of the 5,000 images Vercel resizes free each month.
const BOX_SCAN_ADDRESS = /^https:\/\/(?:gamesdb-)?images\.launchbox-app\.com\//;
const BOX_SCAN_WIDTH = 640;
const BOX_SCAN_QUALITY = 75;

/** The address a game's box scan is loaded from, everywhere it shows. */
export const boxScanUrl = (url: string): string =>
  `/_next/image?url=${encodeURIComponent(url)}&w=${BOX_SCAN_WIDTH}&q=${BOX_SCAN_QUALITY}`;

/** Whether a game's cover is its box, from IGDB. */
export function isBoxCover(url: string | null): boolean {
  return url?.startsWith("https://images.igdb.com/") ?? false;
}

/**
 * Loads a cover straight from providers that resize their own. Vercel's free
 * plan resizes 5,000 images a month, which a large collection and its
 * searches would use up, and then new covers stop loading. Returns undefined
 * for the other providers, whose covers go through Next's optimizer.
 */
export function providerImageLoader(url: string): ImageLoader | undefined {
  if (BOX_SCAN_ADDRESS.test(url)) return ({ src }) => boxScanUrl(src);
  const provider = SIZED_PROVIDERS.find(({ address }) => address.test(url));
  if (!provider) return DIRECT_ADDRESS.test(url) ? ({ src }) => src : undefined;

  return ({ src, width }) => {
    const size = provider.sizes.find((candidate) => candidate.width >= width) ?? provider.sizes.at(-1);
    return size ? src.replace(provider.address, size.replacement) : src;
  };
}
