// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LetterDialog } from "@/features/catalog/letter-dialog";
import type { useCatalogPages } from "@/features/catalog/use-catalog-pages";
import type { CatalogEntry } from "@/types/media";

type Pages = ReturnType<typeof useCatalogPages>;

const fetchMock = vi.fn<typeof fetch>();
const loadMore = vi.fn<Pages["loadMore"]>();
const onClose = vi.fn();
const entries = [{ id: "alien" }, { id: "brazil" }] as CatalogEntry[];

function openDialog() {
  const pages = { listKey: "ownership=OWNED&mediaType=MOVIE", entries, loadMore } as Partial<Pages> as Pages;
  render(<LetterDialog pages={pages} onClose={onClose} returnFocusTo={{ current: null }} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () =>
    Response.json({ letters: [{ letter: "A", start: 0 }, { letter: "B", start: 1 }, { letter: "S", start: 90 }] }),
  );
});

describe("LetterDialog", () => {
  it("only offers the letters the list has", async () => {
    openDialog();

    await waitFor(() => expect(screen.getByRole("button", { name: "B" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "C" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Numbers and symbols" })).toBeDisabled();
    expect(fetchMock.mock.calls[0]![0]).toBe("/api/catalog/letters?ownership=OWNED&mediaType=MOVIE");
  });

  it("goes straight to a letter that's loaded already", async () => {
    openDialog();
    await waitFor(() => expect(screen.getByRole("button", { name: "B" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "B" }));

    expect(loadMore).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("loads up to a letter further on, and a page past it", async () => {
    loadMore.mockResolvedValue([]);
    openDialog();
    await waitFor(() => expect(screen.getByRole("button", { name: "S" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "S" }));

    expect(loadMore).toHaveBeenCalledWith(149);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it("stays open when the titles can't be loaded", async () => {
    loadMore.mockResolvedValue(null);
    openDialog();
    await waitFor(() => expect(screen.getByRole("button", { name: "S" })).toBeEnabled());

    fireEvent.click(screen.getByRole("button", { name: "S" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load that far. Try again.");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says so when the letters can't be loaded", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));

    openDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the letters.");
  });
});
