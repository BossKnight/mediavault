import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";
import type { TitleCredits } from "@/types/media";

/** The main cast and crew of one of the user's vault or wishlist entries. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const entry = await prisma.userMediaProgress.findUnique({
    where: { id, userId },
    select: {
      mediaItem: {
        select: {
          credits: { select: { kind: true, name: true, role: true }, orderBy: { position: "asc" } },
        },
      },
    },
  });
  if (!entry) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ofKind = (wanted: "CAST" | "CREW") =>
    entry.mediaItem.credits.filter(({ kind }) => kind === wanted).map(({ name, role }) => ({ name, role }));
  const credits: TitleCredits = { cast: ofKind("CAST"), crew: ofKind("CREW") };
  return NextResponse.json({ credits });
}
