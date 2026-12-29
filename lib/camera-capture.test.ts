import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureCoverFrame } from "@/lib/camera-capture";

const video = { videoWidth: 1280, videoHeight: 720 } as HTMLVideoElement;
const liveTrack = { readyState: "live" } as MediaStreamTrack;
const endedTrack = { readyState: "ended" } as MediaStreamTrack;

const makeBitmap = (width: number, height: number) => ({ width, height, close: vi.fn() });

const takePhoto = vi.fn();
const grabFrame = vi.fn();

function stubImageCapture() {
  vi.stubGlobal(
    "ImageCapture",
    class {
      takePhoto = takePhoto;
      grabFrame = grabFrame;
    },
  );
}

describe("captureCoverFrame", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    takePhoto.mockReset();
    grabFrame.mockReset();
  });

  it("takes a full photo without the flash and frees it on cleanup", async () => {
    const bitmap = makeBitmap(4000, 3000);
    stubImageCapture();
    const photo = new Blob(["photo"], { type: "image/jpeg" });
    const createImageBitmap = vi.fn().mockResolvedValue(bitmap);
    vi.stubGlobal("createImageBitmap", createImageBitmap);
    takePhoto.mockResolvedValue(photo);

    const frame = await captureCoverFrame(video, liveTrack);
    frame.cleanup();

    expect(takePhoto).toHaveBeenCalledWith({ fillLightMode: "off" });
    expect(createImageBitmap).toHaveBeenCalledWith(photo);
    expect(frame).toMatchObject({ source: bitmap, width: 4000, height: 3000, videoAspect: 16 / 9 });
    expect(bitmap.close).toHaveBeenCalledOnce();
    expect(grabFrame).not.toHaveBeenCalled();
  });

  it("uses a video frame when the camera refuses a photo", async () => {
    const bitmap = makeBitmap(1920, 1080);
    stubImageCapture();
    takePhoto.mockRejectedValue(new Error("refused"));
    grabFrame.mockResolvedValue(bitmap);

    const frame = await captureCoverFrame(video, liveTrack);
    frame.cleanup();

    expect(frame).toMatchObject({ source: bitmap, width: 1920, height: 1080 });
    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it("uses the video element when both captures fail", async () => {
    stubImageCapture();
    takePhoto.mockRejectedValue(new Error("refused"));
    grabFrame.mockRejectedValue(new Error("refused"));

    const frame = await captureCoverFrame(video, liveTrack);

    expect(frame).toMatchObject({ source: video, width: 1280, height: 720 });
  });

  it("uses the video element when the browser has no ImageCapture", async () => {
    vi.stubGlobal("ImageCapture", undefined);

    const frame = await captureCoverFrame(video, liveTrack);

    expect(frame.source).toBe(video);
  });

  it("fails before the camera has shown a picture", async () => {
    const blankVideo = { videoWidth: 0, videoHeight: 0 } as HTMLVideoElement;

    await expect(captureCoverFrame(blankVideo, liveTrack)).rejects.toThrow("hasn't shown a picture yet");
  });

  it.each([
    ["missing", null],
    ["ended", endedTrack],
  ])("uses the video element when the track is %s", async (_state, track) => {
    stubImageCapture();

    const frame = await captureCoverFrame(video, track);

    expect(frame.source).toBe(video);
    expect(takePhoto).not.toHaveBeenCalled();
  });
});
