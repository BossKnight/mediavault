// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ImdbSummary } from "@/features/catalog/imdb-summary";
import type { CatalogEntry } from "@/types/media";

const renderSummary = (fields: Partial<CatalogEntry["mediaItem"]>) =>
  render(<ImdbSummary mediaItem={fields as CatalogEntry["mediaItem"]} />);

describe("ImdbSummary", () => {
  it("shows the rating and votes, and links to IMDb", () => {
    const { container } = renderSummary({ imdbId: "tt0078748", imdbRating: 8.4, imdbVotes: 1_086_681 });

    expect(container).toHaveTextContent("8.4 / 10 on IMDb (1.1M votes)");
    expect(screen.getByRole("link", { name: "View on IMDb" })).toHaveAttribute(
      "href",
      "https://www.imdb.com/title/tt0078748/",
    );
  });

  it("says when a new title's rating will arrive", () => {
    renderSummary({ imdbId: null, imdbRating: null, imdbVotes: null });

    expect(screen.getByText(/Ratings and cast update once a day/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
