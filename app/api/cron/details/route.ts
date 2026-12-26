import { NextResponse } from "next/server";
import { isScheduler } from "@/lib/cron-auth";
import { fillMissingPrintings } from "@/lib/book-printing";
import { recordJobRun } from "@/lib/job-runs";
import { fillMissingDetails } from "@/lib/missing-details";

// The most Vercel's free plan allows.
export const maxDuration = 300;

/** Books' printings first: they're few, and stop early enough to leave the rest most of the run. */
async function fillDetails() {
  const printings = await fillMissingPrintings();
  return { ...(await fillMissingDetails()), printings };
}

/** Fills blank covers, plots, genres and books' printing details once a day (see vercel.json for its schedule). */
export async function GET(request: Request) {
  if (!isScheduler(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const summary = await recordJobRun("details", fillDetails);
    console.info("Missing details update finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Missing details update failed", error);
    return NextResponse.json({ error: "The missing details update failed. Check the server logs." }, { status: 500 });
  }
}
