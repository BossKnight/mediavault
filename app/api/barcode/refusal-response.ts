import { NextResponse } from "next/server";
import { BarcodeRefusal } from "@/lib/find-barcode";

/** Answers with why a barcode wasn't looked up. Any other error is thrown on. */
export function refusalResponse(error: unknown): NextResponse {
  if (!(error instanceof BarcodeRefusal)) throw error;
  const { message, status, retryAfterSeconds } = error;
  const headers = retryAfterSeconds === null ? undefined : { "Retry-After": String(retryAfterSeconds) };
  return NextResponse.json({ error: message }, { status, headers });
}
