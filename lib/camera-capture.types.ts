/** The browser's ImageCapture, with the method TypeScript's own types leave out. */
export interface BrowserImageCapture extends ImageCapture {
  grabFrame(): Promise<ImageBitmap>;
}

export interface CapturedFrame {
  source: ImageBitmap | HTMLVideoElement;
  width: number;
  height: number;
  /** Width over height of the live video, which can show less than a full photo does. */
  videoAspect: number;
  /** Frees the picture's memory. Call it once the frame has been drawn. */
  cleanup: () => void;
}
