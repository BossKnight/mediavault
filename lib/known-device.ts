import { randomUUID, timingSafeEqual } from "node:crypto";
import { signWithAppSecret } from "@/lib/password";

export const DEVICE_COOKIE = "mediavault-device";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const signDevice = (deviceId: string, email: string) => signWithAppSecret("known-device", `${deviceId}:${email}`);

/**
 * Marks a browser as one the account's owner has used. It doesn't sign anyone
 * in: it only gives the browser its own count of sign-in attempts. Signing out
 * leaves it in place, since that's when it's needed.
 */
export function createDeviceCookie(email: string) {
  const deviceId = randomUUID();
  return {
    name: DEVICE_COOKIE,
    value: `${deviceId}.${signDevice(deviceId, email)}`,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/auth",
    maxAge: ONE_YEAR_SECONDS,
  };
}

/** The device's id, or null when the cookie is missing, altered or another account's. */
export function readDeviceId(cookieValue: string | undefined, email: string): string | null {
  const [deviceId, signature] = cookieValue?.split(".") ?? [];
  if (!deviceId || !signature) return null;

  const actual = Buffer.from(signature);
  const expected = Buffer.from(signDevice(deviceId, email));
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? deviceId : null;
}
