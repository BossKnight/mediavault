import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Camera } from "@/components/ui/icons";
import { CameraControls } from "@/features/catalog/camera-controls";
import { FormatPicker } from "@/features/catalog/format-picker";
import { OwnedCopiesNote } from "@/features/catalog/owned-copies-note";
import { MediaTypeSelect } from "@/features/catalog/media-type-select";
import { PrintedIsbnSwitch } from "@/features/catalog/printed-isbn-switch";
import { useBarcodeCamera } from "@/features/catalog/use-barcode-camera";
import { usePrintedIsbn } from "@/features/catalog/use-printed-isbn";
import { OwnershipResult } from "@/features/scan/ownership-result";
import { ScanHint } from "@/features/scan/scan-hint";
import { type ScanMode, ScanModeSwitch } from "@/features/scan/scan-mode-switch";
import { TypedCodeForm } from "@/features/scan/typed-code-form";
import { type CaptureMessage, useCodeCapture } from "@/features/scan/use-code-capture";
import { useScanChoice } from "@/features/scan/use-scan-choice";
import { useOwnershipCheck } from "@/features/scan/use-ownership-check";
import type { useScans } from "@/features/scan/use-scans";
import { cn } from "@/lib/utils";
import { formatLabel, hasPrintedIsbn, platformName, type MediaType } from "@/types/media";

const MESSAGE_TONES: Record<CaptureMessage["tone"], string> = {
  saved: "text-success",
  known: "text-muted-foreground",
  owned: "text-foreground",
  error: "text-danger",
};

const MODE_HINTS: Record<ScanMode, string> = {
  add: "Each barcode is saved as you scan it. Titles are found while this page is open.",
  check: "Nothing is saved. Most answers go by title, so compare the format and edition yourself.",
};

interface ScanCaptureProps {
  mode: ScanMode;
  onModeChange: (mode: ScanMode) => void;
  savedChoice?: string;
  scans: Pick<ReturnType<typeof useScans>, "save" | "isPending">;
}

/** Reads one barcode after another, from the camera or typed in, to save each or only check for it. */
export function ScanCapture({ mode, onModeChange, savedChoice, scans }: ScanCaptureProps) {
  const choice = useScanChoice(savedChoice);
  const { mediaType, format } = choice;
  const capture = useCodeCapture(scans, mediaType, format);
  const ownership = useOwnershipCheck(mediaType);
  const isChecking = mode === "check";
  const printed = usePrintedIsbn();
  const { videoRef, state, start, stop, controls } = useBarcodeCamera({
    onRead: isChecking ? ownership.handleRead : capture.handleRead,
    readsBooks: mediaType === "BOOK",
    printedReader: printed.reader,
  });
  const typeId = useId();
  const isCameraOn = state === "starting" || state === "scanning";

  function changeType(type: MediaType) {
    choice.changeType(type);
    printed.turnOff();
    ownership.clear();
  }

  return (
    <section aria-label="Scan" className="flex flex-col gap-6 rounded-card border border-border bg-surface p-4 sm:p-6">
      <div className="flex flex-col gap-2">
        <ScanModeSwitch
          value={mode}
          onChange={(next) => {
            ownership.clear();
            onModeChange(next);
          }}
        />
        <p className="text-sm text-muted-foreground">{MODE_HINTS[mode]}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={typeId} className="text-sm font-medium text-surface-foreground">
          What are you scanning?
        </label>
        <MediaTypeSelect id={typeId} value={mediaType} onChange={changeType} />
      </div>

      {!isChecking && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium text-surface-foreground">{formatLabel(mediaType)} (optional)</p>
          <FormatPicker key={mediaType} mediaType={mediaType} value={format} onChange={choice.changeFormat} />
          <p className="text-sm text-muted-foreground">
            {/* A format nobody picked today would otherwise go unnoticed onto a whole stack. */}
            {choice.isFromLastTime && format && (
              <strong className="font-medium text-surface-foreground">{platformName(format)} is from last time. </strong>
            )}
            Applies to every barcode you scan until you change it.
          </p>
        </div>
      )}

      <ScanHint mediaType={mediaType} />
      {isCameraOn && (
        <div
          className={cn(
            "relative aspect-video w-full overflow-hidden rounded-lg bg-black",
            // Leaves room for the answer below without scrolling.
            isChecking && "max-h-[30vh]",
          )}
        >
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-8 rounded-lg border-2 border-white/70" />
        </div>
      )}
      {isChecking && (
        <OwnershipResult check={ownership.check} onRetry={(code) => void ownership.checkTyped(code)} />
      )}
      {isCameraOn && <CameraControls controls={controls} />}
      {isCameraOn && hasPrintedIsbn(mediaType) && <PrintedIsbnSwitch mediaType={mediaType} printed={printed} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button variant={isCameraOn ? "secondary" : "primary"} onClick={isCameraOn ? stop : start}>
          <Camera className="h-4 w-4" />
          {isCameraOn ? "Stop camera" : "Start camera"}
        </Button>
        {!isChecking && <SaveMessage capture={capture} />}
      </div>
      {state === "failed" && (
        <p role="alert" className="text-sm text-danger">
          The camera isn&apos;t available here. Allow camera access and try again, or type the number below.
        </p>
      )}

      <TypedCodeForm
        key={mode}
        mediaType={mediaType}
        submitLabel={isChecking ? "Check" : "Save"}
        onSubmit={isChecking ? ownership.checkTyped : capture.saveTyped}
      />
    </section>
  );
}

/** What happened to the latest barcode. */
function SaveMessage({ capture }: { capture: ReturnType<typeof useCodeCapture> }) {
  return (
    <div role="status">
      <p className={cn("text-sm font-medium", capture.message && MESSAGE_TONES[capture.message.tone])}>
        {capture.message?.text}
        {capture.savedCount > 0 && (
          <span className="font-normal text-muted-foreground"> ({capture.savedCount} saved this visit)</span>
        )}
      </p>
      {capture.message?.ownedCopies && <OwnedCopiesNote copies={capture.message.ownedCopies} />}
    </div>
  );
}
