import { readDeviceId } from "@/lib/known-device";
import { signWithAppSecret } from "@/lib/password";
import { consumeRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

interface SignInAttempt {
  // Lowercase, as accounts store it.
  email: string;
  clientIp: string;
  deviceCookie: string | undefined;
}

/**
 * Counts a sign-in attempt and reports whether it may go ahead. Browsers that
 * haven't signed in to the account before share one limit for it, whatever
 * their IPs. A known one has its own, so using up the shared limit can't keep
 * the owner out. Emails without an account are limited the same way, so the
 * answer doesn't reveal which ones have one.
 */
export async function isSignInAllowed({ email, clientIp, deviceCookie }: SignInAttempt): Promise<boolean> {
  // Checked first and returned early, so other people's attempts never affect a known browser.
  const deviceId = readDeviceId(deviceCookie, email);
  if (deviceId) return (await consumeRateLimit(`login-device:${deviceId}`, RATE_LIMITS.login)).allowed;

  // An IP over its own limit is refused first, so it stops counting against the account.
  const byIp = await consumeRateLimit(`login:${clientIp}`, RATE_LIMITS.login);
  if (!byIp.allowed) return false;

  // Signed so the table doesn't hold emails.
  const accountKey = `login-account:${signWithAppSecret("login-account", email)}`;
  return (await consumeRateLimit(accountKey, RATE_LIMITS.loginAccount)).allowed;
}
