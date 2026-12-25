// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChangelogCard } from "@/features/changelog/changelog-card";

describe("ChangelogCard", () => {
  it("shows the title, date, changes and tags of an update", () => {
    render(
      <ChangelogCard
        entry={{
          id: "sample",
          date: "2026-12-08",
          title: "Sample update",
          sections: ["GAME"],
          added: ["A new thing"],
          fixed: ["A broken thing"],
        }}
      />,
    );

    const card = screen.getByRole("article", { name: "Sample update" });
    expect(card).toHaveTextContent("Dec 8, 2026");
    expect(screen.getByRole("heading", { name: "Fixed" })).toBeInTheDocument();
    expect(screen.getByText("A broken thing")).toBeInTheDocument();
    const tags = within(screen.getByRole("list", { name: "Tags" })).getAllByRole("listitem");
    expect(tags.map((tag) => tag.textContent)).toEqual(["New", "Fixed", "Games"]);
  });

  it("leaves out headings that have no changes", () => {
    render(<ChangelogCard entry={{ id: "sample", date: "2026-12-08", title: "Sample update", changed: ["A change"] }} />);

    expect(screen.queryByRole("heading", { name: "What’s new" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Fixed" })).not.toBeInTheDocument();
  });
});
