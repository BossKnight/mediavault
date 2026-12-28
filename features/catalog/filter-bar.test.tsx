// @vitest-environment jsdom
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FilterBar } from "@/features/catalog/filter-bar";

const onSortChange = vi.fn();

// The bar's search is held by the page, so a small page stands in for it.
function TestPage({ initialSearch }: { initialSearch: string }) {
  const [search, setSearch] = useState(initialSearch);
  return (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      searchesAuthors
      sort="author"
      onSortChange={onSortChange}
      sortOptions={["title", "author"]}
    />
  );
}

const searchField = () => screen.getByRole("textbox", { name: "Filter by title or author" });
const clearButton = () => screen.queryByRole("button", { name: "Clear search" });

describe("FilterBar search", () => {
  it("offers to clear the search only once there is one", () => {
    render(<TestPage initialSearch="" />);
    expect(clearButton()).not.toBeInTheDocument();

    fireEvent.change(searchField(), { target: { value: "Goosebumps" } });

    expect(clearButton()).toBeInTheDocument();
  });

  it("empties the field, returns focus to it and leaves the sort alone", () => {
    render(<TestPage initialSearch="Don't Go To Sleep" />);

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(searchField()).toHaveValue("");
    expect(searchField()).toHaveFocus();
    expect(clearButton()).not.toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveValue("author");
    expect(onSortChange).not.toHaveBeenCalled();
  });
});
