// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChangelogCard } from "@/features/changelog/changelog-card";

describe("ChangelogCard", () => {
  it("shows the title, the date and each section's changes, with the app first", () => {
    render(
      <ChangelogCard
        day={{
          date: "2026-12-08",
          title: "Sample day",
          sections: {
            GAME: { new: ["A new thing"], fixed: ["A broken thing"] },
            APP: { new: ["A new page"] },
          },
        }}
      />,
    );

    expect(screen.getByRole("article", { name: "Sample day" })).toHaveTextContent("December 8, 2026");
    const sections = screen.getAllByRole("heading", { level: 3 });
    expect(sections.map((heading) => heading.textContent)).toEqual(["MediaVault", "Games"]);
    const games = within(screen.getByRole("region", { name: "Games" }));
    const groups = games.getAllByRole("heading", { level: 4 });
    expect(groups.map((heading) => heading.textContent)).toEqual(["New", "Fixed"]);
    expect(games.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["A new thing", "A broken thing"]);
  });

  it("leaves out sections and headings that have no changes", () => {
    render(<ChangelogCard day={{ date: "2026-12-08", title: "Sample day", sections: { BOOK: { fixed: ["A fix"] } } }} />);

    expect(screen.queryByRole("heading", { name: "MediaVault" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "New" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Fixed" })).toBeInTheDocument();
  });
});
