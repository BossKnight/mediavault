// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("next-auth/react", () => ({ signOut }));

import { SignOutButton } from "@/features/auth/sign-out-button";
import { saveAddDraft } from "@/lib/add-draft";
import { saveRecentBarcode } from "@/lib/recent-barcodes";
import type { UnifiedSearchResult } from "@/types/media";

it("clears what the device kept, then signs out", async () => {
  saveRecentBarcode([], "9780261103573");
  saveAddDraft({ result: { title: "Alien" } as UnifiedSearchResult, copies: [] });
  render(<SignOutButton />);

  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));

  await waitFor(() => expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/login" }));
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
});
