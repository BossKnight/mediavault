// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilterTags } from "@/features/catalog/filter-tags";
import { SectionFilterControl } from "@/features/catalog/section-filter-control";
import type { FilterChoices, SectionFilter } from "@/types/media";

const genres = (count: number): SectionFilter => ({
  key: "genre",
  total: count,
  options: [{ value: "Racing", label: "Racing", count }],
});
const platforms: SectionFilter = {
  key: "format",
  total: 9,
  options: [{ value: "PS4", label: "PlayStation 4", count: 9 }],
};

function renderControl(choices: FilterChoices = {}) {
  const onChange = vi.fn();
  render(
    <SectionFilterControl
      mediaType="GAME"
      filters={[platforms, genres(9)]}
      narrowedFilters={[platforms, genres(4)]}
      choices={choices}
      onChange={onChange}
    />,
  );
  return onChange;
}

describe("SectionFilterControl", () => {
  it("switches the list from its heading", () => {
    const onChange = renderControl();

    fireEvent.change(screen.getByRole("combobox", { name: "Filter by" }), { target: { value: "genre" } });
    fireEvent.click(screen.getByRole("button", { name: "Racing 9" }));

    expect(onChange).toHaveBeenCalledWith("genre", "Racing");
  });

  it("opens on the filter in use, and counts what the others leave", () => {
    renderControl({ format: "PS4" });
    const menu = screen.getByRole("combobox", { name: "Filter by" });

    expect(menu).toHaveValue("format");
    fireEvent.change(menu, { target: { value: "genre" } });
    expect(screen.getByRole("button", { name: "Racing 4" })).toBeInTheDocument();
  });
});

describe("FilterTags", () => {
  it("removes one filter or all of them", () => {
    const onRemove = vi.fn();
    const onClear = vi.fn();
    render(<FilterTags mediaType="GAME" choices={{ format: "PS4", date: "1990s" }} onRemove={onRemove} onClear={onClear} />);

    fireEvent.click(screen.getByRole("button", { name: "Remove filter Platform: PlayStation 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));

    expect(onRemove).toHaveBeenCalledWith("format");
    expect(onClear).toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "Filters in use" })).toHaveFocus();
  });
});
