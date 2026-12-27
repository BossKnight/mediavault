import { apiErrorMessage } from "@/lib/session-expired";
import type { MediaType } from "@/types/media";
import type { OwnershipAnswer, Scan, ScanOutcome } from "@/types/scan";

/** A failed request. `retryAfterSeconds` is set when a lookup limit was reached. */
export class ScanRequestError extends Error {
  constructor(
    message: string,
    public status: number | null,
    public retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "ScanRequestError";
  }
}

async function request<Answer>(url: string, init: RequestInit, failure: string): Promise<Answer> {
  const response = await fetch(url, init).catch(() => {
    throw new ScanRequestError("The connection dropped. Check it, then try again.", null);
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { retryAfterSeconds } = (data ?? {}) as { retryAfterSeconds?: number };
    throw new ScanRequestError(apiErrorMessage(response, data, failure), response.status, retryAfterSeconds ?? null);
  }
  return data as Answer;
}

export function saveScan(scan: {
  code: string;
  mediaType: MediaType;
  format: string | null;
}): Promise<ScanOutcome> {
  const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(scan) };
  return request("/api/scans", init, "Couldn't save this barcode. Scan it again.");
}

export async function lookUpScan(id: string): Promise<Scan> {
  const { scan } = await request<{ scan: Scan }>(
    `/api/scans/${id}/lookup`,
    { method: "POST" },
    "Couldn't look up this barcode.",
  );
  return scan;
}

export async function removeScan(id: string): Promise<void> {
  await request(`/api/scans/${id}`, { method: "DELETE" }, "Couldn't remove this barcode.");
}

export function checkOwnership(code: string, mediaType: MediaType): Promise<OwnershipAnswer> {
  const params = new URLSearchParams({ code, type: mediaType });
  return request(`/api/barcode/ownership?${params}`, {}, "Couldn't check this barcode. Try again.");
}
