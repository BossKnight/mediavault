// @vitest-environment jsdom
import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copy as makeCopy } from "@/features/catalog/__tests__/entry-fixtures";
import { BookPrintingFields } from "@/features/catalog/book-printing-fields";
import type { CatalogCopy } from "@/types/media";

const ISBN = "9780553573404";
let matches: () => Response;
const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => matches());

beforeEach(() => {
  matches = () => new Response(JSON.stringify({ titles: [] }));
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const PRINTING = { publisher: "Bantam Books", pageCount: 835, publicationDate: "1997-08-04" };

function renderFields(fields: Partial<CatalogCopy>) {
  let latest = makeCopy(fields);
  function Fields() {
    const [copy, setCopy] = useState(latest);
    latest = { ...latest, ...copy };
    return <BookPrintingFields entryId="entry-1" copy={copy} isLookedUp onChange={(next) => setCopy((current) => ({ ...current, ...next }))} />;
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

describe("BookPrintingFields page count", () => {
  it("says at once when it's more than can be saved", () => {
    renderFields({ isbn: ISBN, barcode: ISBN });

    type("Pages", "20001");
    expect(screen.getByRole("alert").textContent).toBe("Enter at most 20,000 pages.");

    type("Pages", "20000");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("BookPrintingFields ISBN check", () => {
  it("warns when another book has the ISBN, and stops once it's changed", async () => {
    matches = () => new Response(JSON.stringify({ titles: ["Say Cheese and Die!"] }));
    renderFields({});

    type("ISBN", ISBN);

    expect(await screen.findByText(/already has this ISBN/)).toHaveTextContent("“Say Cheese and Die!”");
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(`/api/catalog/entry-1/isbn-matches?isbn=${ISBN}`);
    type("ISBN", "978");
    expect(screen.queryByText(/already has this ISBN/)).not.toBeInTheDocument();
  });

  it("says when it couldn't check", async () => {
    matches = () => new Response(JSON.stringify({ error: "nope" }), { status: 500 });
    renderFields({ isbn: ISBN, barcode: ISBN });

    expect(await screen.findByText(/Couldn’t check/)).toBeInTheDocument();
  });

  it("stays quiet for a new ISBN, and doesn't check a half-typed one", async () => {
    renderFields({});

    type("ISBN", "97805");
    type("ISBN", ISBN);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
