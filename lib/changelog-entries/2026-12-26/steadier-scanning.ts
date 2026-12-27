import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  headline: "Easier scanning",
  sections: {
    APP: {
      new: [
        "Scanning copes better with a shaky hand: the camera checks more pictures each second, and a second barcode reader steps in when the first finds nothing.",
        "Turn on the flashlight or zoom in while scanning, on phones that allow it. Your phone may ask for camera access again.",
      ],
    },
  },
};
