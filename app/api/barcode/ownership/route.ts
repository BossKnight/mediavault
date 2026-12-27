import { NextResponse } from "next/server";
import { refusalResponse } from "@/app/api/barcode/refusal-response";
import { isReadableBarcode } from "@/lib/barcode-input";
import { readMediaTypeParam } from "@/lib/catalog-params";
import { INCOMPLETE_BARCODE_MESSAGE, readBarcodeParam } from "@/lib/find-barcode";
import { isIsbn } from "@/lib/isbn";
import { checkOwnership } from "@/lib/ownership-check";
import { getCurrentUserId } from "@/lib/session";

const MEDIA_WITH_ISBN = ["BOOK", "COMIC", "MANGA"];

/** Says whether the user owns what a barcode (`code`) of a media `type` is on. Saves nothing. */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const mediaType = readMediaTypeParam(searchParams.get("type"));
  if (!mediaType) return NextResponse.json({ error: "Choose what you're scanning." }, { status: 400 });
  const code = readBarcodeParam(searchParams.get("code"));
  if (!isReadableBarcode(code, mediaType)) {
    return NextResponse.json({ error: INCOMPLETE_BARCODE_MESSAGE }, { status: 400 });
  }
  if (isIsbn(code) && !MEDIA_WITH_ISBN.includes(mediaType)) {
    return NextResponse.json(
      { error: "That's a book's barcode. Choose Books, Comics or Manga to check it." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(await checkOwnership(userId, code, mediaType));
  } catch (error) {
    return refusalResponse(error);
  }
}
