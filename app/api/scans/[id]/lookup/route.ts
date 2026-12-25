import { NextResponse } from "next/server";
import { type BarcodeKind, barcodeKind } from "@/lib/barcode-input";
import { type LookupLimit, lookupLimit } from "@/lib/barcode-lookup";
import { prisma } from "@/lib/prisma";
import { RATE_LIMITS, consumeRateLimit } from "@/lib/rate-limit";
import { lookUpScan, toScan } from "@/lib/scans";
import { getCurrentUserId } from "@/lib/session";
import type { Scan } from "@/types/scan";

// UPCitemdb counts by server address, whoever is asking, so product lookups share one count.
const LOOKUP_RATES = {
  isbn: { key: (userId: string) => `isbn:${userId}`, rule: RATE_LIMITS.isbn },
  comic: { key: (userId: string) => `comic:${userId}`, rule: RATE_LIMITS.comic },
  product: { key: () => "scan:product", rule: RATE_LIMITS.scan },
} satisfies Record<BarcodeKind, unknown>;

function limitResponse({ message, retryAfterSeconds }: LookupLimit) {
  return NextResponse.json(
    { error: message, retryAfterSeconds },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

async function overRateLimit(scan: Scan, userId: string): Promise<LookupLimit | null> {
  // The barcode is already known, and only the title search has to be repeated.
  if (scan.productName) return null;
  const { key, rule } = LOOKUP_RATES[barcodeKind(scan.code, scan.mediaType)];
  const { allowed, retryAfterSeconds } = await consumeRateLimit(key(userId), rule);
  return allowed ? null : { message: "Too many lookups at once. The rest will follow.", retryAfterSeconds };
}

/** Finds the titles a saved scan could be. A 429 says how long to wait before asking again. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const row = await prisma.scannedBarcode.findFirst({ where: { id, userId } });
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const scan = await toScan(row);
  if (scan.results) return NextResponse.json({ scan });

  const limit = await overRateLimit(scan, userId);
  if (limit) return limitResponse(limit);

  try {
    const updated = await lookUpScan(scan);
    if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ scan: updated });
  } catch (error) {
    const reached = lookupLimit(error);
    if (reached) return limitResponse(reached);
    console.error("Scan lookup failed", error);
    return NextResponse.json({ error: "Barcode lookup is temporarily unavailable" }, { status: 502 });
  }
}
