import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { hashPassword, signWithAppSecret } from "@/lib/password";
import { prisma } from "@/lib/prisma";

export const RESET_LINK_MINUTES = 30;

const payloadSchema = z.object({ userId: z.string(), expiresAt: z.number() });

interface PasswordOwner {
  id: string;
  passwordHash: string;
}

/**
 * The signature covers the current password hash, so a link stops working
 * once the password changes. That makes links single-use without storing them.
 */
function signPayload(encodedPayload: string, passwordHash: string): string {
  return signWithAppSecret("password-reset", `${encodedPayload}:${passwordHash}`);
}

export function createResetToken(user: PasswordOwner): string {
  const expiresAt = Date.now() + RESET_LINK_MINUTES * 60 * 1000;
  const encodedPayload = Buffer.from(JSON.stringify({ userId: user.id, expiresAt })).toString("base64url");
  return `${encodedPayload}.${signPayload(encodedPayload, user.passwordHash)}`;
}

function decodePayload(encodedPayload: string) {
  try {
    const payload: unknown = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    return payloadSchema.safeParse(payload).data ?? null;
  } catch {
    return null;
  }
}

function isSameSignature(actual: string, expected: string): boolean {
  const actualBytes = Buffer.from(actual);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

interface ResetAccount extends PasswordOwner {
  email: string;
}

/** The account a reset link belongs to, or null if it's invalid, expired or used. */
export async function findUserByResetToken(token: string): Promise<ResetAccount | null> {
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  const payload = decodePayload(encodedPayload);
  if (!payload || payload.expiresAt <= Date.now()) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true, passwordHash: true },
  });
  if (!user || !isSameSignature(signature, signPayload(encodedPayload, user.passwordHash))) return null;
  return user;
}

/** Sets a new password. Returns the account's email, or null if the link is invalid, expired or used. */
export async function resetPassword(token: string, newPassword: string): Promise<string | null> {
  const user = await findUserByResetToken(token);
  if (!user) return null;

  const passwordHash = await hashPassword(newPassword);
  // Matching the old hash too means only one of two simultaneous uses of a
  // link can succeed.
  const { count } = await prisma.user.updateMany({
    where: { id: user.id, passwordHash: user.passwordHash },
    data: { passwordHash },
  });
  // The email lets the reset route mark this browser as known.
  return count === 1 ? user.email : null;
}
