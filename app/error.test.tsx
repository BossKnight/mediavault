// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";

describe("ErrorPage", () => {
  // The page logs what went wrong, which would clutter the test output.
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("asks for the page again", () => {
    const retry = vi.fn();
    render(<ErrorPage error={new Error("No database")} retry={retry} />);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it("offers a way back to the vault", () => {
    render(<ErrorPage error={new Error("No database")} retry={() => {}} />);

    expect(screen.getByRole("link", { name: "Go to your vault" })).toHaveAttribute("href", "/vault");
  });
});
