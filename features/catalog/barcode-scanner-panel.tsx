"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { apiErrorMessage } from "@/lib/session-expired";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/icons";
import { cleanBarcodeInput, isCompleteBarcodeLength, isFinishedBarcode, withRecentCode } from "@/lib/barcode-input";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

// EAN-13 covers both general product barcodes and ISBN-13 (its "Bookland"
// 978/979 prefix); EAN-8/UPC-A/UPC-E round out what's actually printed on
// physical media and books.
const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];
const RECENT_CODES_KEY = "mediavault-recent-barcodes";
// How long typing must pause before a finished-looking code is looked up.
const TYPING_PAUSE_MS = 500;

function loadRecentCodes(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_CODES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface BarcodeScannerPanelProps {
  mediaType: MediaType;
  onResults: (results: UnifiedSearchResult[]) => void;
  onBack: () => void;
}

/**
 * The barcode entry step, rendered inside AddItemModal's single dialog
 * rather than its own nested Dialog (see AddItemModal for why).
 *
 * Manual entry is the primary path here, not a fallback: camera decoding
 * only works where the browser implements BarcodeDetector, which Safari
 * and Firefox don't, so a flow that depends on the camera working doesn't
 * work for a large share of phones. A pasted code is looked up right away
 * and a typed one after a short pause, and recent codes are kept one tap
 * away, so this path stays fast with or without a camera.
 *
 * AddItemModal mounts this fresh each time the step is entered and
 * unmounts it on leaving, so "start the camera on mount, stop it on
 * unmount" is this component's whole camera lifecycle, no open/close
 * prop needed.
 */
export function BarcodeScannerPanel({ mediaType, onResults, onBack }: BarcodeScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const resolvedRef = useRef(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Computed once on mount: this panel only mounts after a user clicks
  // "Scan barcode", so it never renders on the server.
  const [cameraSupported] = useState(() => Boolean(window.BarcodeDetector));
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [recentCodes, setRecentCodes] = useState<string[]>([]);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [cameraState, setCameraState] = useState<"starting" | "scanning" | "stopped">("starting");
  const manualCodeId = useId();

  useEffect(() => {
    setRecentCodes(loadRecentCodes());
    return () => clearTimeout(typingTimerRef.current);
  }, []);

  function stopCamera() {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  // Bumped whenever a camera session starts or the panel unmounts, so a
  // getUserMedia call that resolves late (unmount, React's dev double-mount,
  // or a newer "Scan again") can tell it's stale and release its stream.
  const cameraSessionRef = useRef(0);

  function startCamera() {
    if (!window.BarcodeDetector) return;

    const session = ++cameraSessionRef.current;
    const detector = new window.BarcodeDetector({ formats: BARCODE_FORMATS });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        if (session !== cameraSessionRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        setCameraState("scanning");

        intervalRef.current = setInterval(async () => {
          if (resolvedRef.current || !videoRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const code = barcodes[0]?.rawValue;
            if (code && !resolvedRef.current) {
              resolvedRef.current = true;
              stopCamera();
              setCameraState("stopped");
              void performLookup(code);
            }
          } catch {
            // A transient decode failure on one frame isn't worth surfacing;
            // the loop just tries again on the next frame.
          }
        }, 400);
      })
      .catch(() => {
        if (session === cameraSessionRef.current) {
          setCameraError("Camera access wasn't available. Use the barcode number above instead.");
        }
      });
  }

  function endCameraSession() {
    cameraSessionRef.current++;
    stopCamera();
  }

  useEffect(() => {
    if (cameraSupported) startCamera();

    return endCameraSession;
    // Runs once per mount by design; see the component doc comment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The camera stops once a code is read, and isn't restarted automatically
  // after a failed lookup: it would immediately re-read the same barcode.
  function handleScanAgain() {
    setLookupError(null);
    setCameraState("starting");
    startCamera();
  }

  async function performLookup(code: string) {
    clearTimeout(typingTimerRef.current);
    setLooking(true);
    setLookupError(null);
    setRecentCodes((current) => {
      const next = withRecentCode(current, code);
      try {
        localStorage.setItem(RECENT_CODES_KEY, JSON.stringify(next));
      } catch {
        // Recent codes are a convenience, not required for the lookup
        // itself: a full or unavailable localStorage just means the
        // list doesn't persist this time.
      }
      return next;
    });

    try {
      const response = await fetch(
        `/api/barcode?code=${encodeURIComponent(code)}&type=${mediaType.toLowerCase()}`,
      );
      const data = await response.json();

      if (!response.ok) {
        setLookupError(apiErrorMessage(response, data, "Couldn't look up that barcode."));
        return;
      }
      if (!data.results || data.results.length === 0) {
        setLookupError("No match found for that barcode. Try searching by title instead.");
        return;
      }

      onResults(data.results as UnifiedSearchResult[]);
    } catch {
      setLookupError("Couldn't look up that barcode. Check your connection and try again.");
    } finally {
      setLooking(false);
      resolvedRef.current = false;
    }
  }

  function handleTyping(raw: string) {
    const cleaned = cleanBarcodeInput(raw);
    setManualCode(cleaned);
    clearTimeout(typingTimerRef.current);
    if (isFinishedBarcode(cleaned, mediaType) && !looking) {
      typingTimerRef.current = setTimeout(() => void performLookup(cleaned), TYPING_PAUSE_MS);
    }
  }

  // A pasted or recent code arrives whole, so it's looked up right away
  // rather than waiting for the user to also hit "Look up."
  function handleWholeCode(raw: string) {
    clearTimeout(typingTimerRef.current);
    const cleaned = cleanBarcodeInput(raw);
    setManualCode(cleaned);
    if (isCompleteBarcodeLength(cleaned, mediaType) && !looking) {
      void performLookup(cleaned);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (!text) return;
    event.preventDefault();
    handleWholeCode(text);
  }

  function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!manualCode || looking) return;
    void performLookup(manualCode);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
        <div className="flex flex-col gap-1.5 text-sm">
          <label htmlFor={manualCodeId} className="font-medium text-surface-foreground">
            Barcode or ISBN number
          </label>
          <div className="flex gap-2">
            <Input
              id={manualCodeId}
              value={manualCode}
              onChange={(event) => handleTyping(event.target.value)}
              onPaste={handlePaste}
              placeholder="e.g. 9780261103573"
              inputMode="numeric"
              className="flex-1"
              autoFocus
            />
            <Button type="submit" disabled={!manualCode || looking}>
              {looking ? "Looking up..." : "Look up"}
            </Button>
          </div>
          <span className="text-xs text-muted-foreground">
            {mediaType === "COMIC"
              ? "Include the small digits to the right of the barcode: they say which issue it is. No small digits? Press Look up."
              : "Type it, paste it, or scan it with a handheld scanner. The lookup starts once the number is complete."}
          </span>
        </div>

        {recentCodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Recent:</span>
            {recentCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleWholeCode(code)}
                disabled={looking}
                className="focus-ring rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {code}
              </button>
            ))}
          </div>
        )}
      </form>

      {lookupError && <ErrorMessage message={lookupError} />}

      {cameraError && (
        <p role="alert" className="text-sm text-danger">
          {cameraError}
        </p>
      )}

      {cameraSupported && !cameraError && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden />
            or use your camera
            <span className="h-px flex-1 bg-border" aria-hidden />
          </div>
          <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/70" />
            {looking && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-sm text-white">
                <Loader className="h-4 w-4" />
                Looking that up...
              </div>
            )}
            {cameraState === "stopped" && !looking && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                <Button type="button" variant="secondary" onClick={handleScanAgain}>
                  Scan again
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <Button type="button" variant="secondary" onClick={onBack} disabled={looking}>
        Back
      </Button>
    </div>
  );
}
