/**
 * Whether `email` may create an account. SIGNUP_ALLOWED_EMAILS holds a
 * comma-separated list. Without one, sign-up is open in development but
 * closed in production, so a forgotten setting can't leave a public site
 * open to strangers spending the owner's API quotas.
 */
export function isSignupAllowed(email: string): boolean {
  const allowedEmails = (process.env.SIGNUP_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  if (allowedEmails.length === 0) return process.env.NODE_ENV !== "production";
  return allowedEmails.includes(email.trim().toLowerCase());
}
