// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { VolumePicker } from "@/features/catalog/volume-picker";

const RELEASED = Array.from({ length: 113 }, (_, index) => index + 1);

function Picker({ released = RELEASED, initial = [] }: { released?: number[] | null; initial?: number[] }) {
  const [volumes, setVolumes] = useState(initial);
  return (
    <>
      <VolumePicker released={released} volumes={volumes} onChange={setVolumes} />
      <span data-testid="chosen">{volumes.join(",")}</span>
    </>
  );
}

const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const chosen = () => screen.getByTestId("chosen").textContent;

describe("VolumePicker", () => {
  it("turns single volumes on and off", () => {
    render(<Picker />);
    tap("Volume 100");
    tap("Volume 2");
    expect(chosen()).toBe("2,100");
    tap("Volume 2");
    expect(chosen()).toBe("100");
  });

  it("fills a range from two taps and keeps what was chosen", () => {
    render(<Picker initial={[1]} />);
    tap("Select a range");
    tap("Volume 5");
    expect(screen.getByRole("status")).toHaveTextContent("Volume 5 is first");
    tap("Volume 3");
    expect(chosen()).toBe("1,3,4,5");
  });

  it("selects and clears everything", () => {
    render(<Picker />);
    tap("Select all");
    expect(screen.getByRole("status")).toHaveTextContent("113 volumes selected");
    tap("Clear");
    expect(chosen()).toBe("");
  });

  it("offers a first few when the volumes couldn't be looked up, and more on request", () => {
    render(<Picker released={null} />);
    expect(screen.queryByRole("button", { name: "Select all" })).not.toBeInTheDocument();
    tap("More volumes");
    expect(screen.getByRole("button", { name: "Volume 11" })).toHaveFocus();
  });

  it("has no text field, so no keyboard opens on a phone", () => {
    render(<Picker />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
