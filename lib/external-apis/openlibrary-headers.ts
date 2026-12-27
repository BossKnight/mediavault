/**
 * Headers for every Open Library request. It allows apps that give their name and a
 * contact three times as many requests. The contact is a setting because this
 * repository is public, and without one the app stays anonymous.
 */
export function openLibraryHeaders(): Record<string, string> {
  const contact = process.env.OPEN_LIBRARY_CONTACT?.trim();
  return { Accept: "application/json", ...(contact && { "User-Agent": `MediaVault (${contact})` }) };
}
