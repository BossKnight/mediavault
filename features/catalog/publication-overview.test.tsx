// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { CatalogEntry } from "@/types/media";

const comic = { seriesName: "Avengers", seriesStartYear: 2016, issueNumber: "8", publisher: "Marvel Comics" };

function renderDetails(entry: CatalogEntry) {
  return render(<EntryOverview entry={entry} headingLevel="h1" actions={null} />);
}

function makeComic(details: Partial<CatalogEntry["mediaItem"]>, fields: Partial<CatalogEntry> = {}) {
  const entry = makeEntry("COMIC", fields);
  return { ...entry, mediaItem: { ...entry.mediaItem, source: "VERSEDB" as const, title: "Avengers #8", comic, ...details } };
}

beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) =>
    url.endsWith("/credits")
      ? Response.json({ credits: { cast: [], crew: [{ name: "Phil Noto", role: "Artist, Colorist" }] } })
      : Response.json({ result: { volumes: [1, 2, 3] } }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("a comic's details", () => {
  it("shows its number, dates, publisher and creators by job", async () => {
    const published = { coverDate: "2017-08-01T00:00:00.000Z", pageCount: 32, language: "en", minAge: 12 };
    renderDetails(makeComic({ releaseDate: "2017-06-07T00:00:00.000Z", comic: { ...comic, ...published } }));

    expect(screen.getByRole("heading", { level: 1, name: "Avengers (2016) #8" })).toBeInTheDocument();
    for (const fact of ["Jun 7, 2017", "Aug 2017", "Marvel Comics", "Modern Age", "English", "Ages 12+", "32 pages"]) {
      expect(screen.getByText(fact)).toBeInTheDocument();
    }
    expect(await screen.findByRole("region", { name: "Creators" })).toHaveTextContent("ArtistPhil NotoColoristPhil Noto");
  });

  it("names the variant cover owned", async () => {
    renderDetails(makeComic({}, { copies: [copy({ variantName: "Mary Jane Variant C" })] }));

    expect(screen.getAllByText("Mary Jane Variant C").length).toBeGreaterThan(0);
    await screen.findByRole("region", { name: "Creators" });
  });

  it("leaves out whatever isn't known", async () => {
    renderDetails(makeComic({ comic: null, title: "Haunted Mask" }));

    expect(screen.getByRole("heading", { level: 1, name: "Haunted Mask" })).toBeInTheDocument();
    expect(screen.queryByText(/pages|Ages|Release|Cover:/)).not.toBeInTheDocument();
    await screen.findByRole("region", { name: "Creators" });
  });

  it("keeps the publisher's name when the logo doesn't load", async () => {
    const publisherLogoUrl = "https://media.versedb.com/marvel.webp";
    const { container } = renderDetails(makeComic({ comic: { ...comic, publisherLogoUrl } }));
    const findLogo = () => container.querySelector('img[src*="marvel.webp"]');

    fireEvent.error(findLogo()!);

    expect(findLogo()).toBeNull();
    expect(screen.getByText("Marvel Comics")).toBeInTheDocument();
    await screen.findByRole("region", { name: "Creators" });
  });
});

describe("a manga's details", () => {
  it("counts the volumes owned among those released", async () => {
    renderDetails(makeEntry("MANGA", { copies: [copy({ format: "Paperback", volumes: [1, 2] })] }));

    expect(await screen.findByRole("heading", { name: "Example 2 of 3 volumes owned" })).toBeInTheDocument();
    expect(screen.getByText("3 volumes")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "In your vault" })).toHaveTextContent("3 (1 of 3)");
  });

  it("isn't marked as owned on the wishlist", async () => {
    renderDetails(makeEntry("MANGA", { ownership: "WISHLIST", wantedFormat: "Box set" }));

    expect(await screen.findByText("3 volumes")).toBeInTheDocument();
    expect(screen.queryByText("In your vault")).not.toBeInTheDocument();
    expect(screen.getByText("Box set")).toBeInTheDocument();
  });
});
