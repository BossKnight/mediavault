import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchSortNeighbors } from "@/lib/catalog-query";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { getCurrentUserId } from "@/lib/session";
import { MAX_TITLE_LENGTH } from "@/types/media";

const sortTitleSchema = z.string().trim().min(1).max(MAX_TITLE_LENGTH);

/** Names the titles an entry would sit between if it had the sort title in `sortTitle`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = sortTitleSchema.safeParse(new URL(request.url).searchParams.get("sortTitle"));
  if (!parsed.success) return NextResponse.json({ error: "Enter a sort title" }, { status: 400 });

  const { id } = await params;
  const entry = await loadOwnedEntry(id, userId);
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ neighbors: await fetchSortNeighbors(userId, entry, parsed.data) });
}
