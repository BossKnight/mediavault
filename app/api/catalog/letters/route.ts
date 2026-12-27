import { NextResponse } from "next/server";
import { readListParams } from "@/app/api/catalog/list-params";
import { fetchLetterStarts } from "@/lib/catalog-query";
import { getCurrentUserId } from "@/lib/session";

/**
 * Where each letter begins in one of the current user's lists when it's sorted
 * by title. Takes the same filters as the list itself (see ../route.ts).
 */
export async function GET(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const letters = await fetchLetterStarts(userId, readListParams(new URL(request.url).searchParams));
  return NextResponse.json({ letters });
}
