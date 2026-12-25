import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { fillMissingDetails } from "@/lib/missing-details";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Fills blank book, comic and manga details once a day (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await fillMissingDetails();
    console.info("Missing details update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Missing details update failed", error);
    return NextResponse.json({ error: "The missing details update failed. Check the server logs." }, { status: 500 });
  }
}
