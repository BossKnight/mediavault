import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { updateEpisodes } from "@/lib/show-episodes";
import { recordJobRun } from "@/lib/job-runs";
import { deleteOldIpAddresses } from "@/lib/rate-limit";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Looks up the seasons and episodes of TV shows once a day, and forgets old IP addresses (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // First, so a slow or failed update can't stop it.
  await deleteOldIpAddresses();
  try {
    const summary = await recordJobRun("episodes", updateEpisodes);
    console.info("Episode update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Episode update failed", error);
    return NextResponse.json({ error: "The episode update failed. Check the server logs." }, { status: 500 });
  }
}
