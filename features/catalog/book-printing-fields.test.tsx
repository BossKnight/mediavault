// @vitest-environment jsdom
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { copy as makeCopy } from "@/features/catalog/__tests__/entry-fixtures";
import { BookPrintingFields } from "@/features/catalog/book-printing-fields";
import type { CatalogCopy } from "@/types/media";

const ISBN = "9780553573404";
const PRINTING = { publisher: "Bantam Books", pageCount: 835, publicationDate: "1997-08-04" };

function renderFields(fields: Partial<CatalogCopy>) {
  let latest = makeCopy(fields);
  function Fields() {
    const [copy, setCopy] = useState(latest);
    latest = { ...latest, ...copy };
    return <BookPrintingFields copy={copy} isLookedUp onChange={(next) => setCopy((current) => ({ ...current, ...next }))} />;
  }
  render(<Fields />);
  return () => latest;
}
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });

describe("BookPrintingFields", () => {
  it("shows the saved details, with the date written out", () => {
    renderFields({ isbn: ISBN, barcode: ISBN, ...PRINTING });

    expect(field("ISBN").value).toBe(ISBN);
    expect(field("Pages").value).toBe("835");
    expect(field("Publication date").value).toBe("Aug 4, 1997");
  });

  it("clears details that belong to the old ISBN, and brings them back with it", () => {
    const current = renderFields({ isbn: ISBN, barcode: ISBN, ...PRINTING });

    type("ISBN", "9780553103540");
    expect(current()).toMatchObject({ barcode: "9780553103540", publisher: null, pageCount: null, publicationDate: null });
    expect(field("Publication date").value).toBe("");

    type("ISBN", ISBN);
    expect(current()).toMatchObject({ barcode: ISBN, ...PRINTING });
  });

  it("keeps details typed for a book that had no ISBN", () => {
    const current = renderFields({ publisher: "Scholastic" });

    type("ISBN", ISBN);

    expect(current()).toMatchObject({ barcode: ISBN, publisher: "Scholastic" });
  });

  it("keeps an older paperback's own barcode when its ISBN is left alone", () => {
    const current = renderFields({ isbn: ISBN, barcode: "07678300599057260" });

    type("Pages", "4x12");
    type("Publication date", "Mar 5");

    expect(current()).toMatchObject({ barcode: "07678300599057260", pageCount: 412, publicationDate: "Mar 5" });
    expect(field("Publication date").value).toBe("Mar 5");
  });
});
