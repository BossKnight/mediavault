import { type RefObject, useEffect, useRef, useState } from "react";
import { createBackupReader } from "@/features/catalog/backup-reader";
import type { PrintedIsbnReader } from "@/features/catalog/printed-isbn-reader";
import { createAddOnReader } from "@/features/catalog/read-add-on";
import { useCameraControls } from "@/features/catalog/use-camera-controls";
import { isIsbn } from "@/lib/isbn";

// EAN-13 covers both general product barcodes and ISBN-13 (its "Bookland"
// 978/979 prefix); EAN-8/UPC-A/UPC-E round out what's actually printed on
// physical media and books.
const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

export type CameraState = "off" | "starting" | "scanning" | "failed";

interface BarcodeCameraOptions {
  // Called each time a barcode or ISBN is read the same way twice, until the camera stops.
  onRead: (code: string) => void;
  startsOnMount?: boolean;
  // Whether to read the 5 digits beside an older paperback's barcode.
  readsBooks: boolean;
  // Reads the ISBN printed on a book or manga instead of barcodes, while it's set.
  printedReader: PrintedIsbnReader | null;
}

interface BarcodeCamera {
  videoRef: RefObject<HTMLVideoElement | null>;
  state: CameraState;
  start: () => void;
  stop: () => void;
  controls: ReturnType<typeof useCameraControls>;
}

// A shaky hand still gives a sharp frame now and then, so many are tried.
const FRAME_INTERVAL_MS = 100;

// The digits beside a barcode are too small to read at the default 640 by 480.
// Chrome only allows zooming when it's asked for along with the camera.
const CAMERA: MediaTrackConstraints & { zoom: boolean } = {
  facingMode: "environment",
  width: { ideal: 1280 },
  height: { ideal: 720 },
  zoom: true,
};

/** Null when the camera is refused or missing, or the browser can't read barcodes with it. */
async function requestCamera(): Promise<MediaStream | null> {
  if (!window.BarcodeDetector) return null;
  try {
    return await navigator.mediaDevices.getUserMedia({ video: CAMERA });
  } catch {
    return null;
  }
}

/** Reads barcodes from the back camera, where the browser has BarcodeDetector. Turns the camera off on unmount. */
export function useBarcodeCamera({
  onRead,
  readsBooks,
  printedReader,
  startsOnMount = false,
}: BarcodeCameraOptions): BarcodeCamera {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);
  // Bumped whenever the camera starts or stops, so a permission prompt or a
  // frame that resolves late can tell it's stale.
  const sessionRef = useRef(0);
  const onReadRef = useRef(onRead);
  const readsBooksRef = useRef(readsBooks);
  const printedReaderRef = useRef(printedReader);
  const controls = useCameraControls();
  const [state, setState] = useState<CameraState>(startsOnMount ? "starting" : "off");

  useEffect(() => {
    onReadRef.current = onRead;
    readsBooksRef.current = readsBooks;
    printedReaderRef.current = printedReader;
  });

  function readFrames(detector: BarcodeDetector, session: number) {
    let isReading = false;
    let lastCode: string | null = null;
    const completeWithAddOn = createAddOnReader();
    const readWithBackup = createBackupReader();

    async function readBarcode(video: HTMLVideoElement) {
      const codes = (await detector.detect(video)).map(({ rawValue }) => rawValue);
      const code = codes.find(isIsbn) ?? codes[0] ?? (await readWithBackup(video));
      return code && readsBooksRef.current ? completeWithAddOn(code, video) : code;
    }

    intervalRef.current = setInterval(async () => {
      const video = videoRef.current;
      if (isReading || !video) return;
      isReading = true;
      try {
        const reader = printedReaderRef.current;
        const code = await (reader ? reader.read(video) : readBarcode(video));
        if (!code || session !== sessionRef.current || reader !== printedReaderRef.current) return;
        // A blurred frame can pass for another barcode, but rarely twice. The printed reader checks this itself.
        const isTrusted = reader !== null || code === lastCode;
        lastCode = code;
        if (isTrusted) onReadRef.current(code);
      } catch {
        // A transient decode failure on one frame isn't worth surfacing;
        // the loop just tries again on the next frame.
      } finally {
        isReading = false;
      }
    }, FRAME_INTERVAL_MS);
  }

  async function open() {
    const session = ++sessionRef.current;
    const stream = await requestCamera();
    if (session !== sessionRef.current) {
      stream?.getTracks().forEach((track) => track.stop());
      return;
    }
    if (!stream || !window.BarcodeDetector) {
      setState("failed");
      return;
    }
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      // Rejects if the camera is stopped before the first frame.
      videoRef.current.play().catch(() => {});
    }
    controls.attach(stream.getVideoTracks()[0] ?? null);
    setState("scanning");
    readFrames(new window.BarcodeDetector({ formats: BARCODE_FORMATS }), session);
  }

  function close() {
    sessionRef.current++;
    clearInterval(intervalRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    // State only changes once the camera answers, after the effect is over.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (startsOnMount) void open();
    return close;
    // Runs once per mount by design: later starts come from `start`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    videoRef,
    state,
    start: () => {
      setState("starting");
      void open();
    },
    stop: () => {
      close();
      controls.attach(null);
      setState("off");
    },
    controls,
  };
}
