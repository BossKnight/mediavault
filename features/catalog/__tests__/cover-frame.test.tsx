// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CoverFrame } from "@/features/catalog/cover-frame";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";

it("shows the title in place of a cover that fails to load", () => {
  const entry = makeEntry("MOVIE", { titleOverride: "Alien", coverUrlOverride: "https://example.com/gone.jpg" });
  const { container } = render(<CoverFrame entry={entry} sizes="100px" />);
  const cover = container.querySelector("img");
  expect(screen.queryByText("Alien")).not.toBeInTheDocument();

  if (cover) fireEvent.error(cover);

  expect(screen.getByText("Alien")).toBeInTheDocument();
});
