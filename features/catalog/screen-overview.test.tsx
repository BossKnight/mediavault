// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { CatalogEntry, MediaType, ShownScreenDetails } from "@/types/media";

const DETAILS: ShownScreenDetails = {
  runtimeMinutes: 116,
  studios: ["Universal Pictures", "Amblin", "Third", "Fourth"],
  certification: "PG",
  backdropUrl: "https://image.tmdb.org/t/p/w1280/back.jpg",
  showStatus: null,
  countries: ["United States of America"],
  language: "en",
  originalTitle: null,
  tagline: null,
};

function renderEntry(mediaType: MediaType, details: Partial<CatalogEntry["mediaItem"]>, fields: Partial<CatalogEntry> = {}) {
  const entry = makeEntry(mediaType, fields);
  return render(
    <EntryOverview entry={{ ...entry, mediaItem: { ...entry.mediaItem, ...details } }} headingLevel="h1" actions={null} />,
  );
}
const valueOf = (label: string) => screen.getByText(label).nextSibling;

beforeEach(() => {
  // The cast and crew have their own tests, so they never arrive here.
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  return () => vi.unstubAllGlobals();
});

describe("a movie or TV show's details", () => {
  it("show a movie's release, duration, main studios, rating and backdrop", () => {
    const { container } = renderEntry(
      "MOVIE",
      { releaseDate: "1985-07-03T00:00:00.000Z", genres: ["Comedy"], screen: DETAILS },
      { platforms: ["4K UHD"] },
    );

    expect(screen.getByRole("list", { name: "Formats you own" })).toHaveTextContent("4K UHD");
    expect(valueOf("Released")).toHaveTextContent("Jul 3, 1985");
    expect(valueOf("Duration")).toHaveTextContent("1 hr 56 min");
    expect(valueOf("Studios")).toHaveTextContent(/^Universal Pictures, Amblin, Third$/);
    expect(valueOf("Language")).toHaveTextContent("English");
    expect(valueOf("Country")).toHaveTextContent("United States of America");
    expect(valueOf("Audience rating")).toHaveTextContent("PG");
    expect(container.querySelector('img[src*="/back.jpg"]')).toBeInTheDocument();
  });

  it("name a show's facts for a show, and say whether it has ended", () => {
    renderEntry("TV", {
      releaseDate: "2003-03-31T00:00:00.000Z",
      screen: { ...DETAILS, countries: ["United States of America", "Canada"], runtimeMinutes: 45, studios: ["Discovery"], showStatus: "Ended" },
    });

    expect(valueOf("Premiered")).toHaveTextContent("Mar 31, 2003");
    expect(valueOf("Episode length")).toHaveTextContent("45 min");
    expect(valueOf("Studio")).toHaveTextContent("Discovery");
    expect(valueOf("Countries")).toHaveTextContent("United States of America, Canada");
    expect(valueOf("Series")).toHaveTextContent("Ended");
  });

  it("show the tagline, a different original title and every studio the user typed", () => {
    const screenDetails = { ...DETAILS, originalTitle: "Retour vers le futur", tagline: "He was never in time." };
    renderEntry("MOVIE", { screen: screenDetails }, { automaticScreen: { studios: [] } });

    expect(valueOf("Original title")).toHaveTextContent("Retour vers le futur");
    expect(screen.getByText("He was never in time.")).toBeInTheDocument();
    expect(valueOf("Studios")).toHaveTextContent("Universal Pictures, Amblin, Third, Fourth");
  });

  it.each(["MOVIE", "TV"] as const)("put the user's own copies above what loads later (%s)", (mediaType) => {
    renderEntry(mediaType, { overview: "The plot." }, { ownership: "OWNED" });

    const copies = screen.getByRole("region", { name: "In your vault" });
    for (const later of screen.getAllByText(/^Loading /)) {
      expect(copies.compareDocumentPosition(later)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it("put the format wanted above what loads later", () => {
    renderEntry("MOVIE", {}, { ownership: "WISHLIST", wantedFormat: "DVD" });

    const wanted = screen.getByText("Format you want:");
    expect(wanted.compareDocumentPosition(screen.getByText(/^Loading /))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("leave out an original title that is already the one shown", () => {
    renderEntry("MOVIE", { screen: { ...DETAILS, originalTitle: "Example" } });

    expect(screen.queryByText("Original title")).not.toBeInTheDocument();
  });

  it("leave out whatever isn't known", () => {
    renderEntry("MOVIE", {});

    expect(screen.getByRole("heading", { level: 1, name: "Example" })).toBeInTheDocument();
    expect(screen.queryByText(/Released|Duration|Studio|Genre|Language|Countr|Audience rating|Unknown/)).not.toBeInTheDocument();
  });
});
