import type {
  CapturedFrame,
  ExtendedMediaTrackCapabilities,
  ExtendedMediaTrackConstraints,
  ImageCaptureConstructor,
  RearCameraStreamResult,
} from "./camera-capture.types";

const REAR_CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
};

function getExtendedCapabilities(
  track: MediaStreamTrack | null,
): ExtendedMediaTrackCapabilities | null {
  if (!track || track.readyState !== "live" || typeof track.getCapabilities !== "function") {
    return null;
  }
  return track.getCapabilities() as ExtendedMediaTrackCapabilities;
}

function getImageCaptureConstructor(): ImageCaptureConstructor | null {
  const globalWithCapture = globalThis as { ImageCapture?: ImageCaptureConstructor };
  return typeof globalWithCapture.ImageCapture === "function"
    ? globalWithCapture.ImageCapture
    : null;
}

async function enableContinuousAutofocus(track: MediaStreamTrack): Promise<void> {
  const caps = getExtendedCapabilities(track);
  if (!caps?.focusMode?.includes("continuous")) {
    return;
  }

  try {
    const constraints: ExtendedMediaTrackConstraints = {
      advanced: [{ focusMode: "continuous" }],
    };
    await track.applyConstraints(constraints);
  } catch {
    // Non-fatal: some Android HAL drivers advertise focusMode but reject dynamic updates.
  }
}

export function detectTorchSupport(track: MediaStreamTrack | null): boolean {
  const caps = getExtendedCapabilities(track);
  if (!caps) {
    return false;
  }
  if (Array.isArray(caps.torch)) {
    return caps.torch.includes(true);
  }
  return caps.torch === true;
}

export async function setTrackTorch(
  track: MediaStreamTrack | null,
  enabled: boolean,
): Promise<boolean> {
  if (!track || !detectTorchSupport(track)) {
    return false;
  }

  try {
    const constraints: ExtendedMediaTrackConstraints = {
      advanced: [{ torch: enabled }],
    };
    await track.applyConstraints(constraints);
    return true;
  } catch {
    return false;
  }
}

export async function startRearCameraStream(): Promise<RearCameraStreamResult> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access is unavailable in this browser context.");
  }

  const stream = await navigator.mediaDevices.getUserMedia(REAR_CAMERA_CONSTRAINTS);
  const videoTrack = stream.getVideoTracks()[0];

  if (!videoTrack) {
    await stopCameraStream(stream);
    throw new Error("No rear video track was returned by the camera.");
  }

  await enableContinuousAutofocus(videoTrack);

  return {
    stream,
    videoTrack,
    torchSupported: detectTorchSupport(videoTrack),
  };
}

function bitmapToCapturedFrame(bitmap: ImageBitmap): CapturedFrame {
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    cleanup: () => bitmap.close(),
  };
}

export async function captureCoverFrame(
  videoElement: HTMLVideoElement,
  videoTrack: MediaStreamTrack | null,
): Promise<CapturedFrame> {
  const ImageCaptureCtor = getImageCaptureConstructor();

  if (ImageCaptureCtor && videoTrack && videoTrack.readyState === "live") {
    const capture = new ImageCaptureCtor(videoTrack);

    // Tier 1: High-res still capture without flash to avoid glossy cover glare.
    try {
      const blob = await capture.takePhoto({ fillLightMode: "off" });
      const bitmap = await createImageBitmap(blob);
      return bitmapToCapturedFrame(bitmap);
    } catch {
      // Fall through to Tier 2 if the device photo pipeline rejects takePhoto().
    }

    // Tier 2: Live video-resolution ImageBitmap via grabFrame().
    try {
      const bitmap = await capture.grabFrame();
      return bitmapToCapturedFrame(bitmap);
    } catch {
      // Fall through to Tier 3 canvas draw from the <video> element.
    }
  }

  // Tier 3: Universal fallback for iOS Safari, Firefox, and desktop browsers.
  return {
    source: videoElement,
    width: videoElement.videoWidth,
    height: videoElement.videoHeight,
    cleanup: () => {},
  };
}

export async function stopCameraStream(
  stream: MediaStream | null,
  videoElement?: HTMLVideoElement | null,
): Promise<void> {
  if (stream) {
    const videoTracks = stream.getVideoTracks();
    for (const track of videoTracks) {
      if (detectTorchSupport(track)) {
        // Explicitly turn off LED before stopping the track to prevent stuck torch on Android.
        await setTrackTorch(track, false);
      }
    }

    for (const track of stream.getTracks()) {
      track.stop();
    }
  }

  if (videoElement) {
    videoElement.srcObject = null;
  }
}