// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KeyFacts } from "@/features/catalog/key-facts";
import type { KeyReason } from "@/types/media";

const firstAppearances = (count: number): KeyReason[] =>
  Array.from({ length: count }, (_, index) => ({
    category: "FIRST_APPEARANCE",
    description: `First appearance of Character ${index + 1}`,
  }));

describe("KeyFacts", () => {
  it("groups the facts by kind", () => {
    render(<KeyFacts keyReasons={[{ category: "DEATH", description: "Death of Gwen Stacy" }]} />);

    expect(screen.getByRole("term")).toHaveTextContent("Deaths");
    expect(screen.getByRole("definition")).toHaveTextContent("Death of Gwen Stacy");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shortens a long group until asked for all of it", () => {
    render(<KeyFacts keyReasons={firstAppearances(8)} />);
    expect(screen.getAllByRole("definition")).toHaveLength(5);

    fireEvent.click(screen.getByRole("button", { name: "Show all 8" }));

    expect(screen.getAllByRole("definition")).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows nothing for an ordinary issue", () => {
    const { container } = render(<KeyFacts keyReasons={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
