import { NextResponse } from "next/server";
import { boxPlatforms, toCatalogEntry } from "@/lib/catalog";
import { loadBoxChoices } from "@/lib/game-boxes/choices";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { getCurrentUserId } from "@/lib/session";

/** Lists the boxes a game's cover can be chosen from, for each platform it's on. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const row = await loadOwnedEntry(id, userId);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const entry = toCatalogEntry(row);
  return NextResponse.json({ choices: await loadBoxChoices(entry, boxPlatforms(row, entry.copies)) });
}
