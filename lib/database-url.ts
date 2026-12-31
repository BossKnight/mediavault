const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * The database's address, set to refuse a server that can't prove its identity.
 * Prisma accepts any certificate unless told otherwise. A database on this
 * machine has none, and an `sslaccept` already in the address is kept.
 */
export function withVerifiedServer(address: string): string {
  if (!URL.canParse(address)) return address;
  const url = new URL(address);
  if (LOCAL_HOSTS.includes(url.hostname) || url.searchParams.has("sslaccept")) return address;
  url.searchParams.set("sslmode", "require");
  url.searchParams.set("sslaccept", "strict");
  return url.href;
}
