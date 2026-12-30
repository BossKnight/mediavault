const SECURITY_HEADERS = [
  // No script rule: Next's inline scripts would need a nonce, which makes every page render on request.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  // Scanning needs the camera. The app uses none of the others.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  headers: () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "media.rawg.io" },
      { protocol: "https", hostname: "images.igdb.com" },
      // Book covers: Open Library first, Google Books as the fallback.
      { protocol: "https", hostname: "covers.openlibrary.org" },
      { protocol: "https", hostname: "books.google.com" },
      { protocol: "https", hostname: "media.versedb.com" },
      // Game box scans, always at one size (lib/covers.ts).
      { protocol: "https", hostname: "images.launchbox-app.com" },
      { protocol: "https", hostname: "gamesdb-images.launchbox-app.com" },
    ],
    // Cover art is the dominant asset on every page. AVIF isn't
    // served by default; it's typically 20-30% smaller than WebP at
    // comparable quality for photographic images like posters and box art.
    // Listed first so it's preferred whenever the browser supports it, with
    // WebP as the fallback.
    formats: ["image/avif", "image/webp"],
    // Covers rarely change, and hosts bill each re-optimization. The default
    // of 4 hours would redo every cover several times a day; this is 31 days.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    // Three widths cover a list row, a thumbnail and a detail page on screens up
    // to 3x. Most covers skip this optimizer, to stay within Vercel's free plan
    // (lib/covers.ts). The rest are resized once for each width.
    imageSizes: [128, 384],
    deviceSizes: [640],
    // 90 for the user's own covers, 75 for small search results.
    qualities: [75, 90],
  },
  // Prisma ships its engines for every database as embedded text, for runtimes
  // that can't load a native engine. Vercel can, so these would only add about
  // 56 MB to each function, and every deployment counts against its storage limit.
  outputFileTracingExcludes: {
    "/**": ["node_modules/@prisma/client/runtime/*.wasm-base64.*"],
  },
  experimental: {
    // Radix isn't in Next's built-in optimized-imports list. This lets the
    // compiler rewrite our `import * as X from "@radix-ui/react-dialog"` /
    // "-select" into per-module imports, so a route that only uses Dialog
    // doesn't pull Select's module graph along with it (and vice versa).
    optimizePackageImports: ["@radix-ui/react-dialog", "@radix-ui/react-select"],
  },
};

export default nextConfig;
