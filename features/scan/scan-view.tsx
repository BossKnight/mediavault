"use client";

import { useState } from "react";
import { ScanCapture } from "@/features/scan/scan-capture";
import type { ScanMode } from "@/features/scan/scan-mode-switch";
import { ScanReview } from "@/features/scan/scan-review";
import { useScans } from "@/features/scan/use-scans";
import type { Scan } from "@/types/scan";

interface ScanViewProps {
  initialScans: Scan[];
  /** The type and format picked last time, as the browser sent them. */
  savedChoice?: string;
}

/** Scans a shelf, where every barcode is saved first and its title found and added after, or checks what's in the vault. */
export function ScanView({ initialScans, savedChoice }: ScanViewProps) {
  const scans = useScans(initialScans);
  const [mode, setMode] = useState<ScanMode>("add");

  return (
    <div className="flex flex-col gap-10">
      <ScanCapture mode={mode} onModeChange={setMode} savedChoice={savedChoice} scans={scans} />
      {mode === "add" && <ScanReview scans={scans} />}
    </div>
  );
}
