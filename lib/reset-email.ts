import { RESET_LINK_MINUTES } from "@/lib/password-reset";
import { resetLink } from "@/lib/reset-link";

const RESEND_URL = "https://api.resend.com/emails";
// Resend's shared address needs no domain, but only delivers to the email on
// the Resend account. Sending to anyone else needs a verified domain here.
const FROM_ADDRESS = "MediaVault <onboarding@resend.dev>";
const SEND_TIMEOUT_MS = 10_000;

/**
 * The site's address from its own settings. The request's Host header can be
 * forged, which would put an attacker's address in the emailed link.
 */
function siteUrl(): string | null {
  if (process.env.NEXTAUTH_URL) return process.env.NEXTAUTH_URL;
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return vercelHost ? `https://${vercelHost}` : null;
}

export function isResetEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && siteUrl());
}

export async function sendResetEmail(to: string, token: string): Promise<void> {
  const baseUrl = siteUrl();
  if (!baseUrl) throw new Error("NEXTAUTH_URL is not set");

  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM_ADDRESS,
      to,
      subject: "Reset your MediaVault password",
      text: [
        "Use this link to set a new MediaVault password:",
        resetLink(baseUrl, token),
        `It works once and expires in ${RESET_LINK_MINUTES} minutes.`,
        "If you didn't ask for this, ignore this email. Your password won't change.",
      ].join("\n\n"),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!response.ok) {
    // The error is logged, and Resend's own explanation can name the account's email.
    throw new Error(`Resend refused the reset email (${response.status})`);
  }
}
