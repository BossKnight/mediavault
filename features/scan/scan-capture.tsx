import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Camera } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { CameraControls } from "@/features/catalog/camera-controls";
import { FormatPicker } from "@/features/catalog/format-picker";
import { IsbnXButton } from "@/features/catalog/isbn-x-button";
import { OwnedCopiesNote } from "@/features/catalog/owned-copies-note";
import { MediaTypeSelect } from "@/features/catalog/media-type-select";
import { PrintedIsbnSwitch } from "@/features/catalog/printed-isbn-switch";
import { useBarcodeCamera } from "@/features/catalog/use-barcode-camera";
import { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";
import { type CaptureMessage, useCodeCapture } from "@/features/scan/use-code-capture";
import type { useScans } from "@/features/scan/use-scans";
import { cn } from "@/lib/utils";
import { formatLabel, hasPrintedIsbn, type MediaType } from "@/types/media";

const MESSAGE_TONES: Record<CaptureMessage["tone"], string> = {
  saved: "text-success",
  known: "text-muted-foreground",
  owned: "text-foreground",
  error: "text-danger",
};

interface ScanCaptureProps {
  onSave: ReturnType<typeof useScans>["save"];
}

/** Saves one barcode after another, from the camera or typed in. */
export function ScanCapture({ onSave }: ScanCaptureProps) {
  const [mediaType, setMediaType] = useState<MediaType>("MOVIE");
  const [format, setFormat] = useState<string | null>(null);
  const [typedCode, setTypedCode] = useState("");
  const capture = useCodeCapture(onSave, mediaType, format);
  const printed = usePrintedIsbn();
  const { videoRef, state, start, stop, controls } = useBarcodeCamera({
    onRead: capture.handleRead,
    readsBooks: mediaType === "BOOK",
    printedReader: printed.reader,
  });
  const typeId = useId();
  const codeId = useId();
  const isCameraOn = state === "starting" || state === "scanning";

  function changeType(type: MediaType) {
    setMediaType(type);
    setFormat(null);
    printed.turnOff();
  }

  async function handleTyped(event: FormEvent) {
    event.preventDefault();
    if (await capture.saveTyped(typedCode)) setTypedCode("");
  }

  return (
    <section aria-label="Scan" className="flex flex-col gap-6 rounded-card border border-border bg-surface p-4 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={typeId} className="text-sm font-medium text-surface-foreground">
          What are you scanning?
        </label>
        <MediaTypeSelect id={typeId} value={mediaType} onChange={changeType} />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-surface-foreground">{formatLabel(mediaType)} (optional)</p>
        <FormatPicker key={mediaType} mediaType={mediaType} value={format} onChange={setFormat} />
        <p className="text-sm text-muted-foreground">Applies to every barcode you scan until you change it.</p>
      </div>

      {mediaType === "BOOK" && (
        <p className="text-sm text-muted-foreground">
          On an older paperback, keep the 5 small digits beside the barcode in view. No barcode? Start the camera and
          choose Read a printed ISBN, or type the number from the copyright page.
        </p>
      )}
      {mediaType === "MANGA" && (
        <p className="text-sm text-muted-foreground">
          Scan the barcode that starts with 978 or 979. If it won&apos;t scan, start the camera and choose Read a printed
          ISBN, or type the number.
        </p>
      )}
      {isCameraOn && (
        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black">
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/70" />
        </div>
      )}
      {isCameraOn && <CameraControls controls={controls} />}
      {isCameraOn && hasPrintedIsbn(mediaType) && <PrintedIsbnSwitch mediaType={mediaType} printed={printed} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant={isCameraOn ? "secondary" : "primary"} onClick={isCameraOn ? stop : start}>
          <Camera className="h-4 w-4" />
          {isCameraOn ? "Stop camera" : "Start camera"}
        </Button>
        <div role="status">
          <p className={cn("text-sm font-medium", capture.message && MESSAGE_TONES[capture.message.tone])}>
            {capture.message?.text}
            {capture.savedCount > 0 && (
              <span className="font-normal text-muted-foreground"> ({capture.savedCount} saved this visit)</span>
            )}
          </p>
          {capture.message?.ownedCopies && <OwnedCopiesNote copies={capture.message.ownedCopies} />}
        </div>
      </div>
      {state === "failed" && (
        <p role="alert" className="text-sm text-danger">
          The camera isn&apos;t available here. Allow camera access and try again, or type the number below.
        </p>
      )}

      <form onSubmit={(event) => void handleTyped(event)} className="flex flex-col gap-1.5">
        <label htmlFor={codeId} className="text-sm font-medium text-surface-foreground">
          Or type the number
        </label>
        <div className="flex gap-2">
          <Input
            id={codeId}
            value={typedCode}
            onChange={(event) => setTypedCode(event.target.value)}
            inputMode="numeric"
            autoComplete="off"
            className="flex-1"
          />
          <IsbnXButton code={typedCode} onAdd={setTypedCode} />
          <Button type="submit" variant="secondary" disabled={!typedCode.trim()}>
            Save
          </Button>
        </div>
      </form>
    </section>
  );
}
