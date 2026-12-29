import type { BrowserImageCapture, CapturedFrame } from "@/lib/camera-capture.types";

function openImageCapture(track: MediaStreamTrack | null): BrowserImageCapture | null {
  // Safari and Firefox don't have ImageCapture.
  if (typeof globalThis.ImageCapture !== "function" || track?.readyState !== "live") return null;
  return new globalThis.ImageCapture(track) as BrowserImageCapture;
}

function bitmapToCapturedFrame(bitmap: ImageBitmap, videoAspect: number): CapturedFrame {
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    videoAspect,
    cleanup: () => bitmap.close(),
  };
}

/** The sharpest still the running camera can give: a full photo, then a video frame, then the video element itself. */
export async function captureCoverFrame(
  videoElement: HTMLVideoElement,
  videoTrack: MediaStreamTrack | null,
): Promise<CapturedFrame> {
  if (videoElement.videoWidth === 0) throw new Error("The camera hasn't shown a picture yet");
  const videoAspect = videoElement.videoWidth / videoElement.videoHeight;
  const capture = openImageCapture(videoTrack);

  if (capture) {
    try {
      // A flash would glare on a glossy cover.
      const photo = await capture.takePhoto({ fillLightMode: "off" });
      return bitmapToCapturedFrame(await createImageBitmap(photo), videoAspect);
    } catch (error) {
      console.warn("The camera couldn't take a full photo", error);
    }

    try {
      return bitmapToCapturedFrame(await capture.grabFrame(), videoAspect);
    } catch (error) {
      console.warn("The camera couldn't give a video frame", error);
    }
  }

  return {
    source: videoElement,
    width: videoElement.videoWidth,
    height: videoElement.videoHeight,
    videoAspect,
    cleanup: () => {},
  };
}
