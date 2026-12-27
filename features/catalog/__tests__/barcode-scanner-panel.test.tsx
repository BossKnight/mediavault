// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BarcodeScannerPanel } from "@/features/catalog/barcode-scanner-panel";

const UPC = "043396530218";
const fetchMock = vi.fn(async () => new Response(JSON.stringify({ results: [] }), { status: 200 }));
const lookedUp = () =>
  fetchMock.mock.calls.map(([url]: unknown[]) => new URL(String(url), "http://test").searchParams.get("code"));

const input = () => screen.getByLabelText("Barcode or ISBN number");

async function typeDigits(code: string, pauseMs: number) {
  for (let length = 1; length <= code.length; length++) {
    fireEvent.change(input(), { target: { value: code.slice(0, length) } });
    await act(() => vi.advanceTimersByTimeAsync(pauseMs));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  render(<BarcodeScannerPanel mediaType="MOVIE" onResults={() => {}} onBack={() => {}} />);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("BarcodeScannerPanel typed codes", () => {
  it("looks up a typed barcode once, when it's finished", async () => {
    await typeDigits(UPC, 100);
    expect(fetchMock).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(500));

    expect(lookedUp()).toEqual([UPC]);
  });

  it("doesn't look up a partial code when typing is slow", async () => {
    await typeDigits(UPC, 700);

    expect(lookedUp()).toEqual([UPC]);
  });

  it("looks up a pasted barcode right away", async () => {
    await act(async () => {
      fireEvent.paste(input(), { clipboardData: { getData: () => UPC } });
    });

    expect(lookedUp()).toEqual([UPC]);
  });

  it("names the copies in the vault that have the barcode", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ results: [], ownedCopies: ["Alien (Blu-Ray)"] }));

    await act(async () => {
      fireEvent.paste(input(), { clipboardData: { getData: () => UPC } });
    });

    expect(screen.getByRole("status")).toHaveTextContent("You own thisAlien (Blu-Ray)Matched by barcode.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("doesn't look a code up twice when it's submitted during the pause", async () => {
    await typeDigits(UPC, 0);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Look up" }));
    });
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(lookedUp()).toEqual([UPC]);
  });
});

describe("BarcodeScannerPanel ISBNs from a copyright page", () => {
  it("offers the X a number keyboard lacks", async () => {
    fireEvent.change(input(), { target: { value: "0-439-65548" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Add X to the end of the ISBN" }));
    });

    expect(lookedUp()).toEqual(["043965548X"]);
  });

  it("completes a 9-digit SBN", async () => {
    fireEvent.change(input(), { target: { value: "425-01560-2" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Look up" }));
    });

    expect(lookedUp()).toEqual(["0425015602"]);
  });
});

describe("BarcodeScannerPanel camera", () => {
  it.each([
    ["BOOK", true],
    ["MANGA", true],
    ["COMIC", false],
  ] as const)("offers to read a printed ISBN for %s: %s", async (mediaType, isOffered) => {
    cleanup();
    vi.stubGlobal("BarcodeDetector", class {});
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => new Promise(() => {}) } });

    render(<BarcodeScannerPanel mediaType={mediaType} onResults={() => {}} onBack={() => {}} />);

    expect(screen.queryAllByRole("button", { name: "Read a printed ISBN" })).toHaveLength(isOffered ? 1 : 0);
  });
});
