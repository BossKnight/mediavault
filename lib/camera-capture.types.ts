export type FocusMode = "none" | "manual" | "single-shot" | "continuous";

export interface ExtendedMediaTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean | boolean[];
  focusMode?: FocusMode[];
}

export interface ExtendedMediaTrackConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
  focusMode?: FocusMode;
}

export interface ExtendedMediaTrackConstraints extends MediaTrackConstraints {
  advanced?: ExtendedMediaTrackConstraintSet[];
}

export interface PhotoSettings {
  fillLightMode?: "auto" | "off" | "flash";
  imageHeight?: number;
  imageWidth?: number;
  redEyeReduction?: boolean;
}

export interface BrowserImageCapture {
  readonly track: MediaStreamTrack;
  takePhoto(photoSettings?: PhotoSettings): Promise<Blob>;
  grabFrame(): Promise<ImageBitmap>;
}

export interface ImageCaptureConstructor {
  new (videoTrack: MediaStreamTrack): BrowserImageCapture;
}

export interface ViewfinderCropRect {
  /** Normalized 0..1 coordinates relative to the visible video element box */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CapturedFrame {
  source: ImageBitmap | HTMLVideoElement;
  width: number;
  height: number;
  cleanup: () => void;
}

export interface RearCameraStreamResult {
  stream: MediaStream;
  videoTrack: MediaStreamTrack;
  torchSupported: boolean;
}