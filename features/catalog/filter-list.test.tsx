// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilterList } from "@/features/catalog/filter-list";
import type { MediaType, SectionFilter } from "@/types/media";

const platforms: SectionFilter = {
  key: "format",
  total: 5,
  options: [
    { value: "N64", label: "Nintendo 64", count: 1 },
    { value: "PS4", label: "PlayStation 4", count: 4 },
  ],
};

function renderList({ mediaType = "GAME" as MediaType, filter = platforms, value = null as string | null } = {}) {
  const onChange = vi.fn();
  render(<FilterList mediaType={mediaType} filter={filter} value={value} onChange={onChange} />);
  return onChange;
}

const rows = (name: string) =>
  within(screen.getByRole("group", { name })).getAllByRole("button").map((row) => row.textContent);

describe("FilterList", () => {
  it("lists full names and reports the stored one", () => {
    const onChange = renderList({ value: "PS4" });

    expect(rows("Platform")).toEqual(["All games 5", "Nintendo 64 1", "PlayStation 4 4"]);
    expect(screen.getByRole("button", { pressed: true, name: /PlayStation 4/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Nintendo 64/ }));
    expect(onChange).toHaveBeenCalledWith("N64");
  });

  it("puts the largest first when sorted by count", () => {
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Sort by count" }));

    expect(rows("Platform")).toEqual(["All games 5", "PlayStation 4 4", "Nintendo 64 1"]);
  });

  it("shows every option again when its search is cleared", () => {
    renderList();
    const search = screen.getByRole("textbox", { name: "Search platform" });
    fireEvent.change(search, { target: { value: "ps4" } });

    fireEvent.click(screen.getByRole("button", { name: "Clear platform search" }));

    expect(rows("Platform")).toEqual(["All games 5", "Nintendo 64 1", "PlayStation 4 4"]);
    expect(search).toHaveFocus();
  });

  it("searches by either name, and says when nothing matches", () => {
    renderList();
    const search = screen.getByRole("textbox", { name: "Search platform" });

    fireEvent.change(search, { target: { value: "ps4" } });
    expect(rows("Platform")).toEqual(["All games 5", "PlayStation 4 4"]);

    fireEvent.change(search, { target: { value: "atari" } });
    expect(screen.getByText("No match")).toBeInTheDocument();
  });

  it("keeps a chosen option listed after its last title is gone", () => {
    renderList({ value: "Dreamcast" });

    expect(screen.getByRole("button", { name: "Dreamcast 0" })).toHaveAttribute("aria-pressed", "true");
  });

  it("says that manga counts are volumes", () => {
    renderList({
      mediaType: "MANGA",
      filter: { key: "series", countsVolumes: true, total: 3, options: [{ value: "Naruto", label: "Naruto", count: 3 }] },
    });

    expect(screen.getByRole("button", { name: /^Naruto 3 ?volumes$/ })).toBeInTheDocument();
  });

  it("opens a decade to its years, and starts open on a chosen one", () => {
    const filter: SectionFilter = {
      key: "date",
      total: 3,
      options: [
        { value: "2000s", label: "2000s", count: 1, years: [{ value: "2004", label: "2004", count: 1 }] },
        { value: "1990s", label: "1990s", count: 2, years: [{ value: "1994", label: "1994", count: 2 }] },
      ],
    };
    const onChange = renderList({ mediaType: "MOVIE", filter, value: "1994" });

    expect(screen.getByRole("button", { name: "1994 2" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "2004 1" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Years in the 2000s" }));
    fireEvent.click(screen.getByRole("button", { name: "2004 1" }));
    expect(onChange).toHaveBeenCalledWith("2004");
  });

  it("leaves search out of a short fixed list", () => {
    renderList({ mediaType: "MOVIE" });

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
