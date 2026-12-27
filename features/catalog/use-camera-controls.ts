import { useState } from "react";

// What phones add to a camera track, which TypeScript's own types leave out.
interface CameraCapabilities extends MediaTrackCapabilities {
  focusMode?: string[];
  torch?: boolean;
  zoom?: { min: number; max: number };
}
type CameraSetting = { torch: boolean } | { zoom: number } | { focusMode: "continuous" };

const ZOOM_LEVELS = [1, 2, 3];

async function apply(track: MediaStreamTrack, setting: CameraSetting): Promise<boolean> {
  // Settings replace each other, so the ones already in use are sent again.
  const { advanced = [] } = track.getConstraints();
  try {
    await track.applyConstraints({ ...track.getConstraints(), advanced: [{ ...advanced[0], ...setting }] });
    return true;
  } catch (error) {
    console.warn("The camera refused a setting", setting, error);
    return false;
  }
}

/** The flashlight and zoom of the camera in use, where it has them. */
export function useCameraControls() {
  const [track, setTrack] = useState<MediaStreamTrack | null>(null);
  const [hasFlashlight, setHasFlashlight] = useState(false);
  const [zoomLevels, setZoomLevels] = useState<number[]>([]);
  const [isFlashlightOn, setIsFlashlightOn] = useState(false);
  const [zoom, setZoom] = useState(1);

  /** Keeps refocusing, and offers what a camera that just started can do. Null once it stops. */
  function attach(next: MediaStreamTrack | null) {
    const { focusMode, torch, zoom: range }: CameraCapabilities = next?.getCapabilities?.() ?? {};
    const levels = range ? ZOOM_LEVELS.filter((level) => level >= range.min && level <= range.max) : [];
    setTrack(next);
    setHasFlashlight(torch === true);
    setZoomLevels(levels.length > 1 ? levels : []);
    setIsFlashlightOn(false);
    setZoom(1);
    if (next && focusMode?.includes("continuous")) void apply(next, { focusMode: "continuous" });
  }

  return {
    attach,
    hasFlashlight,
    isFlashlightOn,
    toggleFlashlight: async () => {
      if (track && (await apply(track, { torch: !isFlashlightOn }))) setIsFlashlightOn(!isFlashlightOn);
    },
    zoomLevels,
    zoom,
    zoomTo: async (level: number) => {
      if (track && (await apply(track, { zoom: level }))) setZoom(level);
    },
  };
}
