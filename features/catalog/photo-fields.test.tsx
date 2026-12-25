// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { EntryEditForm } from "@/features/catalog/entry-edit-form";
import type { CatalogEntry } from "@/types/media";

const fetchMock = vi.fn<typeof fetch>();
const JPEG = new Blob(["cropped"], { type: "image/jpeg" });
const front = { id: "front", url: "/api/images/front" };
const back = { id: "back", url: "/api/images/back" };

function renderForm(fields: Partial<CatalogEntry> = {}) {
  const onSaved = vi.fn();
  render(
    <EntryEditForm entry={makeEntry("MOVIE", fields)} onSaved={onSaved} onDeleted={vi.fn()} onCancel={vi.fn()} />,
  );
  return onSaved;
}

const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const requestsTo = (path: string) => fetchMock.mock.calls.filter(([url]) => url === path);
const lastSave = () => JSON.parse(String(requestsTo("/api/catalog/entry-1").at(-1)![1]!.body));

async function addPhoto() {
  const picture = new File(["picture"], "cover.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Upload image", { selector: "input" }), { target: { files: [picture] } });
  fireEvent.click(await screen.findByRole("button", { name: "Use photo" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async (url) =>
    String(url).endsWith("/images") ? Response.json({ photo: front }) : Response.json({ entry: makeEntry("MOVIE") }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("createImageBitmap", async () => ({ width: 600, height: 800, close: () => {} }));
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
  const context = { fillRect: () => {}, drawImage: () => {} } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(JPEG));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PhotoFields", () => {
  it("makes a cropped photo the cover, uploading it only when saved", async () => {
    const onSaved = renderForm();

    await addPhoto();
    expect(screen.getByRole("radio", { name: "Photo 1 (cover)" })).toBeChecked();
    expect(fetchMock).not.toHaveBeenCalled();
    clickButton("Save changes");

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(requestsTo("/api/catalog/entry-1/images")).toHaveLength(1);
    expect(lastSave()).toMatchObject({ coverUrlOverride: front.url, removedImageIds: [] });
  });

  it("doesn't upload a photo twice when saving again after a failure", async () => {
    const onSaved = renderForm();
    await addPhoto();
    fetchMock.mockResolvedValueOnce(Response.json({ photo: front }));
    fetchMock.mockResolvedValueOnce(Response.json({ error: "Try later" }, { status: 500 }));

    clickButton("Save changes");
    await screen.findByRole("alert");
    clickButton("Save changes");

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(requestsTo("/api/catalog/entry-1/images")).toHaveLength(1);
    expect(lastSave()).toMatchObject({ coverUrlOverride: front.url });
  });

  it("keeps the form open when an upload fails", async () => {
    const onSaved = renderForm();
    await addPhoto();
    fetchMock.mockResolvedValue(Response.json({ error: "Photo storage isn't set up yet." }, { status: 503 }));

    clickButton("Save changes");

    expect(await screen.findByRole("alert")).toHaveTextContent("Photo storage isn't set up yet.");
    expect(requestsTo("/api/catalog/entry-1")).toHaveLength(0);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("removes the cover photo and goes back to the original", async () => {
    const onSaved = renderForm({ images: [front, back], coverUrlOverride: front.url });

    clickButton("Remove photo 1");
    expect(screen.getByRole("radio", { name: "Original (cover)" })).toBeChecked();
    clickButton("Save changes");

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(lastSave()).toMatchObject({ coverUrlOverride: null, removedImageIds: ["front"] });
  });

  it("explains a file that isn't a picture", async () => {
    vi.stubGlobal("createImageBitmap", async () => Promise.reject(new Error("unreadable")));
    renderForm();

    const file = new File(["text"], "notes.txt");
    fireEvent.change(screen.getByLabelText("Upload image", { selector: "input" }), { target: { files: [file] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("This file can't be opened");
    expect(screen.queryByRole("button", { name: "Use photo" })).toBeNull();
  });
});
