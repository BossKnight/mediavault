import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { updatePersonPhotos } from "@/lib/person-photos";
import { recordJobRun } from "@/lib/job-runs";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Finds photos of cast and crew once a day (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await recordJobRun("people", updatePersonPhotos);
    console.info("Person photo update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Person photo update failed", error);
    return NextResponse.json({ error: "The photo update failed. Check the server logs." }, { status: 500 });
  }
}
