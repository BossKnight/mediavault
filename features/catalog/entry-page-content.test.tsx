// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import type { CatalogEntry } from "@/types/media";

const router = vi.hoisted(() => ({ back: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const movie = makeEntry("MOVIE", {
  copies: [copy({ format: "4K UHD", edition: "Steelbook" })],
  reviewNotes: "Lent to Sam",
});
movie.mediaItem.overview = "A long plot.";

let updated: CatalogEntry;

// The list a page was opened from is module state, so each test starts afresh.
async function renderPage(entry: CatalogEntry, openedFrom?: "OWNED" | "WISHLIST") {
  vi.resetModules();
  const { rememberListOrigin, isListOutdated } = await import("@/lib/list-return");
  const { EntryPageContent } = await import("@/features/catalog/entry-page-content");
  if (openedFrom) rememberListOrigin(openedFrom);
  render(<EntryPageContent initialEntry={entry} />);
  return { isListOutdated };
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  Object.values(router).forEach((mock) => mock.mockClear());
  updated = movie;
  vi.stubGlobal("fetch", async (url: string) =>
    url.endsWith("/credits")
      ? Response.json({ credits: { cast: [{ name: "Al Pacino", role: "Hanna" }], crew: [] } })
      : Response.json({ entry: updated }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("EntryPageContent details", () => {
  it("shows the plot, cast, copies and notes", async () => {
    await renderPage(movie);

    expect(screen.getByRole("heading", { level: 1, name: "Example" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Plot" })).toHaveTextContent("A long plot.");
    const vault = screen.getByRole("region", { name: "In your vault" });
    expect(vault).not.toHaveTextContent("Status");
    expect(vault).toHaveTextContent("4K UHD · Steelbook");
    expect(vault).toHaveTextContent("Lent to Sam");
    expect(await screen.findByRole("region", { name: "Cast" })).toHaveTextContent("Al Pacino");
  });

  it("leaves out the vault details for a wishlist item", async () => {
    await renderPage(makeEntry("BOOK", { ownership: "WISHLIST" }));

    expect(screen.queryByRole("region", { name: "In your vault" })).not.toBeInTheDocument();
  });
});

describe("EntryPageContent going back", () => {
  it("returns to the list it was opened from as it was left", async () => {
    await renderPage(movie, "OWNED");

    fireEvent.click(screen.getByRole("link", { name: /Back to vault/ }));

    expect(router.back).toHaveBeenCalledOnce();
  });

  it("links to the item's own section when it was opened directly", async () => {
    await renderPage(makeEntry("BOOK", { ownership: "WISHLIST" }));

    expect(screen.getByRole("link", { name: /Back to wishlist/ })).toHaveAttribute("href", "/wishlist?type=BOOK");
  });
});

describe("EntryPageContent editing", () => {
  it("shows what was saved, says where it moved and has the lists load again", async () => {
    updated = { ...movie, ownership: "WISHLIST" };
    const { isListOutdated } = await renderPage(movie);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Wishlist" }));

    fireEvent.click(screen.getByRole("button", { name: "Move to wishlist" }));

    expect(await screen.findByText("Moved to your wishlist.")).toBeInTheDocument();
    // Focus moves in an effect, which can run just after the message appears.
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
    expect(isListOutdated("OWNED")).toBe(true);
  });

  it("goes to the list once the item is removed", async () => {
    await renderPage(movie);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/vault"));
  });
});
