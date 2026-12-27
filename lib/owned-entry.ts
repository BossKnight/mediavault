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
 * Whether an entry's copies differ from the ones an edit started with. Any save that rewrites
 * copies gives them new ids. The entry's own updatedAt can't tell, since adding a copy leaves it alone.
 */
export async function haveCopiesChanged(
  tx: Prisma.TransactionClient,
  progressId: string,
  startingCopyIds: string[],
): Promise<boolean> {
  const stored = await tx.copy.findMany({ where: { progressId }, select: { id: true } });
  return stored.length !== startingCopyIds.length || stored.some(({ id }) => !startingCopyIds.includes(id));
}

/**
 * Makes other saves to this entry wait until the transaction ends. Saving
 * copies rewrites all of them, so two at once would lose one's changes.
 */
export async function lockEntry(tx: Prisma.TransactionClient, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "UserMediaProgress" WHERE id = ${id} FOR UPDATE`;
}
