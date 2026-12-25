import { NextResponse } from "next/server";
import { z } from "zod";
import { cleanBarcodeInput, isReadableBarcode, withoutEanZero } from "@/lib/barcode-input";
import { isIsbn } from "@/lib/isbn";
import { MAX_PLATFORM_LENGTH, canonicalPlatform } from "@/lib/platforms";
import { MAX_SCANS, saveScan } from "@/lib/scans";
import { getCurrentUserId } from "@/lib/session";
import { MEDIA_TYPES } from "@/types/media";

const scanSchema = z
  .object({
    code: z.string().max(40, "That number is too long for a barcode.").transform(cleanBarcodeInput),
    mediaType: z.enum(MEDIA_TYPES),
    format: z
      .string()
      .max(MAX_PLATFORM_LENGTH, `Keep each format or platform under ${MAX_PLATFORM_LENGTH} characters.`)
      .nullable()
      .transform((value) => (value?.trim() ? canonicalPlatform(value) : null)),
  })
  .refine(({ code, mediaType }) => isReadableBarcode(code, mediaType), "That isn't a complete barcode. Check the digits.")
  // Mass market paperbacks also carry a shop barcode, which doesn't name the book.
  .refine(
    ({ code, mediaType }) => mediaType !== "BOOK" || isIsbn(code),
    "That isn't a book's ISBN. Scan the barcode that starts with 978 or 979.",
  )
  .refine(
    ({ code, mediaType }) => ["BOOK", "COMIC", "MANGA"].includes(mediaType) || !isIsbn(code),
    "That's a book's barcode. Choose Books, Comics or Manga to scan it.",
  )
  .transform((scan) => ({ ...scan, code: withoutEanZero(scan.code) }));

/** Saves a scanned barcode, to be looked up later, or says which copies in the vault carry it. */
export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = scanSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }

  const saved = await saveScan(userId, parsed.data);
  if (!saved) {
    return NextResponse.json(
      { error: `You have ${MAX_SCANS} barcodes waiting. Add or remove some to scan more.` },
      { status: 409 },
    );
  }
  return NextResponse.json(saved, { status: "isNew" in saved && saved.isNew ? 201 : 200 });
}
