import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";

const BCRYPT_COST = 12;

/** Stands in for the hash of an account that doesn't exist. No password matches it, but checking one takes as long. */
export const PLACEHOLDER_HASH = `$2b$${BCRYPT_COST}$`.padEnd(60, ".");

export const passwordSchema = z.string().min(8, "Password must be at least 8 characters");

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/**
 * Signs `value` with the app's secret. `purpose` keeps a signature made for
 * one use from being accepted for another.
 */
export function signWithAppSecret(purpose: string, value: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`${purpose}:${value}`).digest("base64url");
}

/**
 * Identifies a password hash without revealing it. Each session carries the
 * fingerprint from when it began, so changing the password ends them all.
 */
export function passwordFingerprint(passwordHash: string): string {
  return signWithAppSecret("session", passwordHash);
}
