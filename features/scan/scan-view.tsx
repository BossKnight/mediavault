"use client";

import { ScanCapture } from "@/features/scan/scan-capture";
import { ScanReview } from "@/features/scan/scan-review";
import { useScans } from "@/features/scan/use-scans";
import type { Scan } from "@/types/scan";

/** Scans a shelf: every barcode is saved first, and its title found and added after. */
export function ScanView({ initialScans }: { initialScans: Scan[] }) {
  const scans = useScans(initialScans);

  return (
    <div className="flex flex-col gap-10">
      <ScanCapture onSave={scans.save} />
      <ScanReview scans={scans} />
    </div>
  );
}
