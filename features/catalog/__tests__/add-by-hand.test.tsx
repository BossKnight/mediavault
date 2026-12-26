// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeEntry } from "@/features/catalog/__tests__/entry-fixtures";
import { AddItemModal } from "@/features/catalog/add-item-modal";
import { EntryDetail } from "@/features/catalog/entry-detail";
import type { CatalogEntry } from "@/types/media";

const manualEntry = (fields: Partial<CatalogEntry> = {}) => {
  const entry = makeEntry("GAME", fields);
  return { ...entry, mediaItem: { ...entry.mediaItem, source: "MANUAL" as const, title: "Super Game Boy" } };
};
const PHOTO = { id: "front", url: "/api/images/front" };

let uploadResponse: () => Response;
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  if (url.startsWith("/api/search")) return Response.json({ results: [] });
  if (url.endsWith("/images")) return uploadResponse();
  if (init?.method === "PUT") {
    return Response.json({ entry: manualEntry({ images: [PHOTO], ...JSON.parse(String(init.body)) }) });
  }
  return Response.json({ entry: manualEntry() }, { status: 201 });
});
const requestsTo = (path: string) => fetchMock.mock.calls.filter(([url]) => url === path);
const bodyOf = (path: string) => JSON.parse(String(requestsTo(path)[0]![1]!.body));
const clickButton = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

async function openManualForm() {
  const onAdded = vi.fn();
  render(
    <AddItemModal
      open
      onOpenChange={() => {}}
      returnFocusTo={{ current: null }}
      onAdded={onAdded}
      defaultMediaType="GAME"
    />,
  );
  fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Super Game Boy" } });
  fireEvent.click(await screen.findByRole("button", { name: "Add it by hand" }));
  return onAdded;
}

async function addPhoto() {
  const picture = new File(["picture"], "cover.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Upload image", { selector: "input" }), { target: { files: [picture] } });
  fireEvent.click(await screen.findByRole("button", { name: "Use photo" }));
  await screen.findByRole("radio", { name: "Photo 1 (cover)" });
}

beforeEach(() => {
  sessionStorage.clear();
  uploadResponse = () => Response.json({ photo: PHOTO }, { status: 201 });
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  vi.stubGlobal("createImageBitmap", async () => ({ width: 600, height: 800, close: () => {} }));
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
  const context = { fillRect: () => {}, drawImage: () => {} } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["cropped"])));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("adding an item by hand", () => {
  it("starts from the search and saves what was typed", async () => {
    const onAdded = await openManualForm();

    expect(screen.getByLabelText("Title")).toHaveValue("Super Game Boy");
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "1994" } });
    fireEvent.change(screen.getByLabelText("Other platform"), { target: { value: "SNES" } });
    clickButton("Add to vault");

    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(bodyOf("/api/catalog")).toMatchObject({
      source: "MANUAL",
      mediaType: "GAME",
      title: "Super Game Boy",
      releaseDate: "1994-01-01",
      copies: [{ format: "SNES" }],
    });
  });

  it("uploads the photo once the item is saved, and makes it the cover", async () => {
    const onAdded = await openManualForm();
    await addPhoto();
    expect(requestsTo("/api/catalog/entry-1/images")).toHaveLength(0);

    clickButton("Add to vault");

    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(bodyOf("/api/catalog/entry-1")).toEqual({ coverUrlOverride: PHOTO.url });
    expect(onAdded.mock.calls[0]![0]).toMatchObject({ coverUrlOverride: PHOTO.url, images: [PHOTO] });
  });

  it("keeps the item and says so when the photo can't be uploaded", async () => {
    uploadResponse = () => Response.json({ error: "Photo storage is almost full." }, { status: 507 });
    const onAdded = await openManualForm();
    await addPhoto();

    clickButton("Add to vault");

    expect(await screen.findByText("Photo storage is almost full.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add another" })).toBeInTheDocument();
    expect(onAdded).toHaveBeenCalledTimes(1);
  });
});

describe("the details of an item added by hand", () => {
  it("has no Refresh details, since no provider lists it", () => {
    const props = { headingLevel: "h2" as const, onUpdated: vi.fn(), onDeleted: vi.fn() };
    const { rerender } = render(<EntryDetail entry={manualEntry()} {...props} />);
    expect(screen.queryByRole("button", { name: "Refresh details" })).toBeNull();

    rerender(<EntryDetail entry={makeEntry("GAME")} {...props} />);
    expect(screen.getByRole("button", { name: "Refresh details" })).toBeInTheDocument();
  });
});
