import { NextResponse } from "next/server";
import { z } from "zod";
import { isIsbn } from "@/lib/isbn";
import { otherBooksWithIsbn } from "@/lib/owned-copies";
import { loadOwnedEntry } from "@/lib/owned-entry";
import { getCurrentUserId } from "@/lib/session";

const isbnSchema = z.string().trim().refine(isIsbn);

/** Names the other books in the vault that already have the ISBN in `isbn`. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = isbnSchema.safeParse(new URL(request.url).searchParams.get("isbn"));
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid ISBN" }, { status: 400 });

  const { id } = await params;
  const entry = await loadOwnedEntry(id, userId);
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ titles: await otherBooksWithIsbn(userId, id, parsed.data) });
}
