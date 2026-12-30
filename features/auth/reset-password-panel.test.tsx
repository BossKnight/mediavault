// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ResetPasswordPanel } from "@/features/auth/reset-password-panel";

const open = (address: string) => {
  window.history.replaceState(null, "", address);
  render(<ResetPasswordPanel />);
};

afterEach(() => window.history.replaceState(null, "", "/"));

describe("the page a reset link opens", () => {
  it("asks for a new password", () => {
    open("/reset-password#token=abc.def");

    expect(screen.getByLabelText("New password")).toBeInTheDocument();
  });

  it.each(["/reset-password", "/reset-password?token=abc.def"])("offers a new link for %s", (address) => {
    open(address);

    expect(screen.getByRole("heading", { name: "This link doesn’t work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
  });
});
