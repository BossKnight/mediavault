import type { Prisma } from "@prisma/client";
import { catalogEntryInclude } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

/** One vault or wishlist entry, or null when it doesn't exist or isn't this user's. */
export async function loadOwnedEntry(id: string, userId: string, client: Prisma.TransactionClient = prisma) {
  const entry = await client.userMediaProgress.findUnique({ where: { id }, include: catalogEntryInclude });
  if (!entry || entry.userId !== userId) return null;
  return entry;
}

/**
 * Makes other saves to this entry wait until the transaction ends. Saving
 * copies rewrites all of them, so two at once would lose one's changes.
 */
export async function lockEntry(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "UserMediaProgress" WHERE id = ${id} FOR UPDATE`;
}
