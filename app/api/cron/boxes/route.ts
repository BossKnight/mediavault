import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { recordJobRun } from "@/lib/job-runs";
import { updateGameBoxes } from "@/lib/game-boxes/update";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Finds the real boxes of games once a day (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await recordJobRun("boxes", () => updateGameBoxes());
    console.info("Game box update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Game box update failed", error);
    return NextResponse.json({ error: "The game box update failed. Check the server logs." }, { status: 500 });
  }
}
