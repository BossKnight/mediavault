// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreditsFooter } from "@/features/navigation/credits-footer";

describe("CreditsFooter", () => {
  it("shows TMDB's logo and required notice", () => {
    render(<CreditsFooter />);

    expect(screen.getByRole("img", { name: "TMDB" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "This product uses the TMDB API but is not endorsed or certified by TMDB.",
    );
  });

  it("shows IMDb's required notice", () => {
    render(<CreditsFooter />);

    expect(screen.getByRole("contentinfo")).toHaveTextContent("information courtesy of IMDb. Used with permission.");
  });

  it.each([
    ["IMDb", "https://www.imdb.com"],
    ["RAWG", "https://rawg.io"],
    ["IGDB", "https://www.igdb.com"],
    ["Open Library", "https://openlibrary.org"],
    ["Google Books", "https://books.google.com"],
    ["UPCitemdb", "https://www.upcitemdb.com"],
  ])("links to %s", (name, href) => {
    render(<CreditsFooter />);

    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });
});
