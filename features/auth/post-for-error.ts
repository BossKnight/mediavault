/** Posts `body` and returns the message to show if it failed, or null if it worked. */
export async function postForError(url: string, body: unknown, fallback: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    const data = await response.json().catch(() => ({}));
    return data.error ?? fallback;
  } catch {
    return "Couldn't reach the server. Check your connection and try again.";
  }
}
