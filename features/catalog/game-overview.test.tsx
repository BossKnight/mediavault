// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy, makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryOverview } from "@/features/catalog/entry-overview";
import type { CatalogEntry } from "@/types/media";

function renderGame(details: Partial<CatalogEntry["mediaItem"]>, fields: Partial<CatalogEntry> = {}) {
  const entry = makeEntry("GAME", fields);
  render(
    <EntryOverview
      entry={{ ...entry, mediaItem: { ...entry.mediaItem, ...details } }}
      headingLevel="h1"
      actions={null}
    />,
  );
}

describe("a game's details", () => {
  it("show every platform owned, the full date and who made it", () => {
    renderGame(
      { releaseDate: "2018-11-13T00:00:00.000Z", genres: ["Platformer"], publisher: "Activision", creator: "Toys for Bob" },
      { platforms: ["PS4", "Xbox One"] },
    );

    expect(screen.getByRole("list", { name: "Platforms you own" })).toHaveTextContent("PlayStation 4Xbox One");
    expect(screen.getByText("Nov 13, 2018")).toBeInTheDocument();
    expect(screen.getByText("Platformer")).toBeInTheDocument();
    expect(screen.getByText("Activision").previousSibling).toHaveTextContent("Publisher");
    expect(screen.getByText("Toys for Bob").previousSibling).toHaveTextContent("Developer");
  });

  it("show the ESRB rating, the Metacritic score and what each copy comes with", () => {
    const copies = [
      copy({ format: "SNES", completeness: "CIB", hasBox: true, hasManual: true, region: "Japan" }),
      copy({ format: "PS2", hasManual: true }),
    ];

    renderGame({ esrbRating: "E", metacriticScores: [{ platform: "SNES", score: 97 }] }, { copies });

    expect(screen.getByText("E").previousSibling).toHaveTextContent("ESRB rating");
    expect(screen.getByText("97 out of 100").previousSibling).toHaveTextContent("Metacritic");
    expect(screen.getByText("Complete in box · Japan")).toBeInTheDocument();
    expect(screen.getByText("Has manual")).toBeInTheDocument();
  });

  it("say which platform each Metacritic score is for when there are several", () => {
    renderGame({ metacriticScores: [{ platform: "PS4", score: 97 }, { platform: "Xbox One", score: 95 }] });

    expect(screen.getByText("97 on PlayStation 4, 95 on Xbox One")).toBeInTheDocument();
  });

  it("say when the only Metacritic score is for the game as a whole", () => {
    renderGame({ metacriticScores: [], overallMetacriticScore: 97 });

    expect(screen.getByText("97 out of 100 overall").previousSibling).toHaveTextContent("Metacritic");
  });

  it("leave out whatever isn't known", () => {
    renderGame({ publisher: null });

    expect(screen.getByRole("heading", { level: 1, name: "Example" })).toBeInTheDocument();
    expect(screen.queryByText(/Publisher|Developer|ESRB|Metacritic|Unknown/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Platforms you own" })).not.toBeInTheDocument();
  });

  it("name the platform wanted on the wishlist", () => {
    renderGame({}, { ownership: "WISHLIST", wantedFormat: "PS2" });

    expect(screen.getByText("PlayStation 2")).toBeInTheDocument();
    expect(screen.queryByText("In your vault")).not.toBeInTheDocument();
  });
});
