import type { MetadataRoute } from "next";

/** Lets phones and computers install MediaVault as an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/vault",
    name: "MediaVault",
    short_name: "MediaVault",
    description: "Keep your movies, TV shows, games, books, comics, and manga in one vault.",
    start_url: "/vault",
    display: "standalone",
    background_color: "#18181a",
    theme_color: "#18181a",
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png" },
      // Android crops this one to its own shape.
      { src: "/icons/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Scan barcodes",
        short_name: "Scan",
        url: "/scan",
        icons: [{ src: "/icons/scan-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
