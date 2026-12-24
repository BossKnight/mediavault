import { catalogEntryInclude } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

/** One vault or wishlist entry, or null when it doesn't exist or isn't this user's. */
export async function loadOwnedEntry(id: string, userId: string) {
  const entry = await prisma.userMediaProgress.findUnique({ where: { id }, include: catalogEntryInclude });
  if (!entry || entry.userId !== userId) return null;
  return entry;
}
