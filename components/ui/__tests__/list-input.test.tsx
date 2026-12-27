// @vitest-environment jsdom
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListInput } from "@/components/ui/list-input";

function renderList(initial: string[], maxItems = 3) {
  function List() {
    const [values, setValues] = useState(initial);
    return <ListInput label="Authors" placeholder="Add an author" values={values} maxItems={maxItems} maxLength={20} onChange={setValues} />;
  }
  render(<List />);
}

const field = () => screen.getByLabelText<HTMLInputElement>("Authors");
const listed = () => screen.queryAllByRole("button").map((button) => button.getAttribute("aria-label"));

function type(value: string) {
  fireEvent.change(field(), { target: { value } });
}

describe("ListInput", () => {
  it("adds what's typed with Enter or by leaving the field, without extra spaces", () => {
    renderList([]);

    type(" Neil Gaiman ");
    fireEvent.keyDown(field(), { key: "Enter" });
    type("Terry Pratchett");
    fireEvent.blur(field());

    expect(listed()).toEqual(["Remove Neil Gaiman", "Remove Terry Pratchett"]);
    expect(field().value).toBe("");
  });

  it("leaves out blanks and repeats", () => {
    renderList(["Neil Gaiman"]);

    type("neil gaiman");
    fireEvent.keyDown(field(), { key: "Enter" });
    type("  ");
    fireEvent.keyDown(field(), { key: "Enter" });

    expect(listed()).toEqual(["Remove Neil Gaiman"]);
  });

  it("removes one, moving the focus to the field", () => {
    renderList(["Neil Gaiman", "Terry Pratchett"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove Neil Gaiman" }));

    expect(listed()).toEqual(["Remove Terry Pratchett"]);
    expect(field()).toHaveFocus();
  });

  it("takes no more when it's full", () => {
    renderList(["One", "Two"], 2);

    expect(field()).toBeDisabled();
  });
});
