// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OtherSectionMatches } from "@/features/catalog/other-section-matches";

const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status });

function renderMatches(...answers: Response[]) {
  const fetchMock = vi.fn();
  for (const response of answers) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal("fetch", fetchMock);
  const onSectionChange = vi.fn();
  render(<OtherSectionMatches ownership="WISHLIST" mediaType="MOVIE" search="tom & jerry" onSectionChange={onSectionChange} />);
  return { fetchMock, onSectionChange };
}

afterEach(() => vi.unstubAllGlobals());

it("asks about this list's other sections, and opens the one pressed", async () => {
  const { fetchMock, onSectionChange } = renderMatches(
    answer({ matches: [{ mediaType: "TV", count: 1 }, { mediaType: "GAME", count: 2 }] }),
  );
  expect(screen.getByRole("status")).toHaveTextContent("Checking your other sections...");

  fireEvent.click(await screen.findByRole("button", { name: "2 in Games" }));

  expect(fetchMock.mock.calls[0]![0]).toBe("/api/catalog/matches?ownership=WISHLIST&mediaType=MOVIE&q=tom+%26+jerry");
  expect(screen.getByRole("button", { name: "1 in TV shows" })).toBeInTheDocument();
  expect(onSectionChange).toHaveBeenCalledExactlyOnceWith("GAME");
});

it("says when the other sections have nothing either", async () => {
  renderMatches(answer({ matches: [] }));

  expect(await screen.findByText("Nothing in your other sections either.")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("offers to try again when it couldn't check", async () => {
  renderMatches(answer({}, 500), answer({ matches: [{ mediaType: "BOOK", count: 3 }] }));

  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByRole("button", { name: "3 in Books" })).toBeInTheDocument();
});
