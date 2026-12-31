const TOKEN_FIELD = "token";

/** The emailed link. Its token follows "#", which browsers never send, so it stays out of the server's logs. */
export function resetLink(siteUrl: string, token: string): string {
  const link = new URL("/reset-password", siteUrl);
  link.hash = new URLSearchParams({ [TOKEN_FIELD]: token }).toString();
  return link.href;
}

/** The token in a reset link's part after "#", or null if there is none. */
export function readResetToken(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, "")).get(TOKEN_FIELD) || null;
}
