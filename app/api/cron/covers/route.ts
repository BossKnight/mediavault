import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { updateGameCovers } from "@/lib/game-covers";
import { recordJobRun } from "@/lib/job-runs";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Finds missing game box covers once a day (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await recordJobRun("covers", updateGameCovers);
    console.info("Game cover update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Game cover update failed", error);
    return NextResponse.json({ error: "The game cover update failed. Check the server logs." }, { status: 500 });
  }
}
