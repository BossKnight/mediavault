import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchMedia } from "@/lib/external-apis";

let asked: URLSearchParams[];
let sentHeaders: Headers[];

beforeEach(() => {
  asked = [];
  sentHeaders = [];
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    sentHeaders.push(new Headers(init?.headers));
    const { searchParams } = new URL(input);
    asked.push(searchParams);
    // Open Library refuses general searches of one or two characters.
    if ((searchParams.get("q")?.length ?? 3) < 3) return new Response(null, { status: 422 });
    return Response.json({ docs: [{ key: "/works/OL1W", title: "It", author_name: ["Stephen King"] }] });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("a book search", () => {
  it.each(["It", "V"])("finds a title as short as %s", async (title) => {
    expect(await searchMedia(title, "BOOK")).toMatchObject([{ title: "It" }]);
    expect(asked[0]?.get("title")).toBe(title);
  });

  it("covers authors as well as titles from three characters on", async () => {
    await searchMedia("Ito", "BOOK");

    expect(asked[0]?.get("q")).toBe("Ito");
  });

  it.each([
    ["names the app and its contact", " librarian@example.com ", "MediaVault (librarian@example.com)"],
    ["stays anonymous without a contact", "", null],
  ])("%s", async (_case, contact, userAgent) => {
    vi.stubEnv("OPEN_LIBRARY_CONTACT", contact);

    await searchMedia("Dracula", "BOOK");

    expect(sentHeaders[0]?.get("User-Agent")).toBe(userAgent);
  });
});
