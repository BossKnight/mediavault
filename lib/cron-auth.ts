import { createHash, timingSafeEqual } from "node:crypto";

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Whether a scheduled run was sent by Vercel's scheduler, which sends CRON_SECRET as a bearer token. */
export function isScheduler(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = request.headers.get("authorization") ?? "";
  // Compared in constant time, so the time taken doesn't give the secret away. Hashed because
  // timingSafeEqual throws when the lengths differ.
  return timingSafeEqual(sha256(sent), sha256(`Bearer ${secret}`));
}
