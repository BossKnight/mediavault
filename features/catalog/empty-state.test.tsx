// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EmptyState } from "@/features/catalog/empty-state";

const fetchMock = vi.fn(async () => new Response(JSON.stringify({ matches: [] })));

const renderEmpty = (props: Partial<Parameters<typeof EmptyState>[0]>) =>
  render(
    <EmptyState
      ownership="OWNED"
      mediaType="MOVIE"
      hasAnyEntries
      search=""
      hasChoices={false}
      onClearFilters={vi.fn()}
      onSectionChange={vi.fn()}
      {...props}
    />,
  );

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

it("names the search when that's all that is in use", async () => {
  renderEmpty({ search: "zelda" });

  expect(screen.getByText("No movies match “zelda”")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Clear search" })).toBeInTheDocument();
  expect(await screen.findByText("Nothing in your other sections either.")).toBeInTheDocument();
});

it("names the filters too when they could be hiding a match", async () => {
  renderEmpty({ search: "zelda", hasChoices: true });

  expect(screen.getByText("No movies match “zelda” and your filters")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  expect(await screen.findByText("Nothing in your other sections either.")).toBeInTheDocument();
});

it.each([
  ["filters alone find nothing", { hasChoices: true }, "No movies match your filters"],
  ["the section is empty", { hasAnyEntries: false, search: "zelda" }, "No movies in your vault yet"],
])("doesn't check other sections when %s", (_, props, heading) => {
  renderEmpty(props);

  expect(screen.getByText(heading)).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});
