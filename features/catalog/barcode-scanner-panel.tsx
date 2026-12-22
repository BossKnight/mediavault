"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/icons";
import { cleanBarcodeInput, isCompleteBarcodeLength, withRecentCode } from "@/lib/barcode-input";
import type { MediaType, UnifiedSearchResult } from "@/types/media";

// EAN-13 covers both general product barcodes and ISBN-13 (its "Bookland"
// 978/979 prefix); EAN-8/UPC-A/UPC-E round out what's actually printed on
// physical media and books.
const BARCODE_FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];
const RECENT_CODES_KEY = "mediavault-recent-barcodes";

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
 * rather than its own nested Dialog — two stacked Radix dialogs would each
 * render a full-screen overlay, and the two would visibly compound.
 *
 * Manual entry is the primary path here, not a fallback: camera decoding
 * only works where the browser implements BarcodeDetector, which Safari
 * and Firefox don't, so a flow that depends on the camera working doesn't
 * work for a large share of phones. Typing or pasting a code auto-submits
 * the moment it reaches a real barcode's length, and recent codes are kept
 * one tap away, so this path stays fast with or without a camera.
 *
 * AddItemModal mounts this fresh each time the step is entered and
 * unmounts it on leaving, so "start the camera on mount, stop it on
 * unmount" is this component's whole camera lifecycle — no open/close
 * prop needed.
 */
export function BarcodeScannerPanel({ mediaType, onResults, onBack }: BarcodeScannerPanelProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const resolvedRef = useRef(false);

  const [cameraSupported, setCameraSupported] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [recentCodes, setRecentCodes] = useState<string[]>([]);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    setRecentCodes(loadRecentCodes());
  }, []);

  function stopCamera() {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    if (!("BarcodeDetector" in window) || !window.BarcodeDetector) {
      setCameraSupported(false);
      return;
    }

    let cancelled = false;
    const detector = new window.BarcodeDetector({ formats: BARCODE_FORMATS });

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        intervalRef.current = setInterval(async () => {
          if (resolvedRef.current || !videoRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const code = barcodes[0]?.rawValue;
            if (code && !resolvedRef.current) {
              resolvedRef.current = true;
              stopCamera();
              void performLookup(code);
            }
          } catch {
            // A transient decode failure on one frame isn't worth surfacing
            // — the loop just tries again on the next frame.
          }
        }, 400);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError("Camera access wasn't available. Use the barcode number above instead.");
        }
      });

    return () => {
      cancelled = true;
      stopCamera();
    };
    // Runs once per mount by design — see the component doc comment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function performLookup(code: string) {
    setLooking(true);
    setLookupError(null);
    setRecentCodes((current) => {
      const next = withRecentCode(current, code);
      try {
        localStorage.setItem(RECENT_CODES_KEY, JSON.stringify(next));
      } catch {
        // Recent codes are a convenience, not required for the lookup
        // itself — a full or unavailable localStorage just means the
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
        setLookupError(data.error ?? "Couldn't look up that barcode.");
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

  // Shared by typing, pasting, and tapping a recent code: cleans whatever
  // came in and, once it's a real barcode's length, looks it up right
  // away rather than waiting for the user to also hit "Look up."
  function handleCodeInput(raw: string) {
    const cleaned = cleanBarcodeInput(raw);
    setManualCode(cleaned);
    if (isCompleteBarcodeLength(cleaned) && !looking) {
      void performLookup(cleaned);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (!text) return;
    event.preventDefault();
    handleCodeInput(text);
  }

  function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!manualCode || looking) return;
    void performLookup(manualCode);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-surface-foreground">Barcode or ISBN number</span>
          <div className="flex gap-2">
            <Input
              value={manualCode}
              onChange={(event) => handleCodeInput(event.target.value)}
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
            Type it, paste it, or scan it with a handheld scanner — this adds the item as soon
            as the number&rsquo;s complete.
          </span>
        </label>

        {recentCodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Recent:</span>
            {recentCodes.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleCodeInput(code)}
                disabled={looking}
                className="focus-ring rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                {code}
              </button>
            ))}
          </div>
        )}
      </form>

      {lookupError && <p className="text-sm text-danger">{lookupError}</p>}

      {cameraError && <p className="text-sm text-danger">{cameraError}</p>}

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
          </div>
        </div>
      )}

      <Button type="button" variant="secondary" onClick={onBack} disabled={looking}>
        Back
      </Button>
    </div>
  );
}
