import { randomUUID, timingSafeEqual } from "node:crypto";
import { signWithAppSecret } from "@/lib/password";

export const DEVICE_COOKIE = "mediavault-device";

// Long enough that a browser used now and then stays known.
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

// The email is part of the signature, so one account's cookie is no use on another.
const signDevice = (deviceId: string, email: string) => signWithAppSecret("known-device", `${deviceId}:${email}`);

/**
 * Marks a browser as one the account's owner has used. It doesn't sign anyone
 * in: it only gives the browser its own count of sign-in attempts. Signing out
 * leaves it in place, since that's when it's needed.
 */
export function createDeviceCookie(email: string) {
  // Random, so each browser gets its own count and the cookie says nothing about its owner.
  const deviceId = randomUUID();
  return {
    name: DEVICE_COOKIE,
    value: `${deviceId}.${signDevice(deviceId, email)}`,
    // Only the sign-in and reset routes need it, so page scripts, other sites
    // and the rest of the app never see it.
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/auth",
    maxAge: ONE_YEAR_SECONDS,
  };
}

/** The device's id, or null when the cookie is missing, altered or another account's. */
export function readDeviceId(cookieValue: string | undefined, email: string): string | null {
  // The browser can send anything here, so a malformed value counts as no cookie.
  const [deviceId, signature] = cookieValue?.split(".") ?? [];
  if (!deviceId || !signature) return null;

  // Compared in constant time, so response times don't help anyone forge a signature.
  // timingSafeEqual throws on different lengths, hence the length check.
  const actual = Buffer.from(signature);
  const expected = Buffer.from(signDevice(deviceId, email));
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? deviceId : null;
}
