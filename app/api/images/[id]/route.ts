import { NextResponse } from "next/server";
import { openPhotoFile } from "@/lib/photo-storage";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/session";

/** One of the user's own photos. Anyone else's is reported as missing. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const image = await prisma.entryImage.findFirst({ where: { id, progress: { userId } } });
  if (!image) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const etag = `"${image.id}"`;
  const headers = {
    // A photo never changes, but a day's copy keeps it from staying long on a shared
    // device. Varying by cookie makes the browser ask again after signing out, when
    // the kept copy must not show.
    "Cache-Control": "private, max-age=86400",
    Vary: "Cookie",
    ETag: etag,
  };
  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, { status: 304, headers });
  }

  try {
    const file = await openPhotoFile(image.pathname);
    if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new NextResponse(file, {
      headers: { ...headers, "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    console.error("Couldn't open a photo", error);
    return NextResponse.json({ error: "Couldn't open this photo right now." }, { status: 502 });
  }
}
