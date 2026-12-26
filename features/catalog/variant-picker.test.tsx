// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VariantPicker } from "@/features/catalog/variant-picker";

const variant = { name: "Cover B", coverUrl: "https://media.versedb.com/b.webp" };
const covers = [{ name: null, coverUrl: null }, variant];

describe("VariantPicker", () => {
  it("picks a listed cover", () => {
    const onChange = vi.fn();
    render(<VariantPicker covers={covers} value={null} onChange={onChange} />);

    fireEvent.click(screen.getByRole("radio", { name: "Cover B" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(variant);
  });

  it("shows the recorded cover, and goes back to the standard one", () => {
    const onChange = vi.fn();
    render(<VariantPicker covers={covers} value="Cover B" onChange={onChange} />);

    expect(screen.getByRole("radio", { name: "Cover B" })).toBeChecked();
    expect(screen.getByLabelText(/Another variant/)).toHaveValue("");
    fireEvent.click(screen.getByRole("radio", { name: "Standard cover" }));

    expect(onChange.mock.calls).toEqual([[null]]);
  });

  it("takes a typed name when the cover isn't listed", () => {
    const onChange = vi.fn();
    render(<VariantPicker covers={[]} value="Mary Jane" onChange={onChange} />);
    const input = screen.getByLabelText(/Variant/);

    expect(input).toHaveValue("Mary Jane");
    fireEvent.change(input, { target: { value: "Mary Jane C" } });
    fireEvent.change(input, { target: { value: "" } });

    expect(onChange.mock.calls).toEqual([[{ name: "Mary Jane C", coverUrl: null }], [null]]);
  });
});
