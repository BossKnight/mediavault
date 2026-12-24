import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { updateImdbData } from "@/lib/imdb/update";

// The most Vercel's free plan allows. The slowest run, with credits, takes
// under a minute.
export const maxDuration = 300;

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Vercel's scheduler sends CRON_SECRET as a bearer token. */
function isScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = request.headers.get("authorization") ?? "";
  return timingSafeEqual(sha256(sent), sha256(`Bearer ${secret}`));
}

/** Runs the daily IMDb update (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await updateImdbData();
    console.info("IMDb update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("IMDb update failed", error);
    return NextResponse.json({ error: "The IMDb update failed. Check the server logs." }, { status: 500 });
  }
}
