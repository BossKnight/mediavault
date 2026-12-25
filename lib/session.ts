import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { passwordFingerprint } from "@/lib/password";
import { prisma } from "@/lib/prisma";

/**
 * Returns the current user's id, or null if no one is signed in or the
 * password has changed since this session began. The check isn't in NextAuth's
 * session callback because NextAuth treats any error there, such as a brief
 * database outage, as a reason to sign the user out.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true },
  });
  if (!user || passwordFingerprint(user.passwordHash) !== session.user.passwordFingerprint) return null;
  return session.user.id;
}
