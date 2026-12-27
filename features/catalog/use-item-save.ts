import { type AnimationEvent, useRef, useState } from "react";
import type { ButtonState } from "@/components/ui/button";
import { clearAddDraft } from "@/lib/add-draft";
import type { CopyFields } from "@/lib/copies";
import { apiErrorMessage } from "@/lib/session-expired";
import type { CatalogEntry, OwnershipStatus, UnifiedSearchResult } from "@/types/media";

// How long the save button shows its check before the dialog moves on to
// the confirmation: long enough to see it drawn (260 ms), short enough not
// to wait on it.
const SUCCESS_HOLD_MS = 320;

/** The list to add a new title to, or adding a copy to the entry already there. */
export type SaveAction = OwnershipStatus | "COPY";

interface ItemSaveOptions {
  selected: UnifiedSearchResult | null;
  copies: CopyFields[];
  // Adds to the new entry what its own request can't carry, before it counts as saved.
  finishEntry: (entry: CatalogEntry) => Promise<CatalogEntry>;
  onSaved: (entry: CatalogEntry) => void;
  // After the button has shown its check.
  onFinished: () => void;
}

/** Saves the Add Item dialog's pick, and tracks how its save buttons look meanwhile. */
export function useItemSave({ selected, copies, finishEntry, onSaved, onFinished }: ItemSaveOptions) {
  // The button that was pressed, and its look: loading while saving, success
  // for a moment after, error (a shake) when the input was rejected.
  const [action, setAction] = useState<SaveAction | null>(null);
  const [state, setState] = useState<ButtonState>("idle");
  const [error, setError] = useState<string | null>(null);
  // The user's vault or wishlist entry for this title, when saving found one.
  const [existingEntry, setExistingEntry] = useState<CatalogEntry | null>(null);
  const [canAddCopy, setCanAddCopy] = useState(false);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The last thing sent and its id. Sending the same thing again reuses the id, so the server can tell a retry from
  // a second copy.
  const lastRequest = useRef({ content: "", id: "" });
  const saving = state === "loading" || state === "success";

  function settle() {
    setAction(null);
    setState("idle");
  }

  function clearError() {
    setError(null);
    setExistingEntry(null);
    setCanAddCopy(false);
  }

  function reset() {
    if (successTimer.current) clearTimeout(successTimer.current);
    successTimer.current = null;
    settle();
    clearError();
  }

  function showRejection(response: Response, data: { entry?: CatalogEntry }, attempted: SaveAction) {
    // Shake only for input the user can fix. A duplicate, an expired session
    // or a server error isn't their mistake.
    if (response.status === 400) setState("error");
    else settle();
    setError(apiErrorMessage(response, data, "Couldn't save this item."));
    if (response.status === 409 && data.entry) {
      setExistingEntry(data.entry);
      setCanAddCopy(attempted === "OWNED" && data.entry.ownership === "OWNED");
      // Already there: nothing left to finish.
      clearAddDraft();
    }
  }

  function identify(url: string, body: object): string {
    const content = JSON.stringify([url, body]);
    if (lastRequest.current.content !== content) lastRequest.current = { content, id: crypto.randomUUID() };
    return lastRequest.current.id;
  }

  function showSuccess(entry: CatalogEntry) {
    // Adding the same thing after this is meant as another copy.
    lastRequest.current = { content: "", id: "" };
    clearAddDraft();
    onSaved(entry);
    setState("success");
    navigator.vibrate?.(10);
    successTimer.current = setTimeout(() => {
      reset();
      onFinished();
    }, SUCCESS_HOLD_MS);
  }

  async function post(attempted: SaveAction, url: string, body: object) {
    if (saving) return;
    setAction(attempted);
    setState("loading");
    // The "Add as another copy" button sits with the error, so that stays
    // while it saves.
    if (attempted !== "COPY") clearError();
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, requestId: identify(url, body) }),
      });
      const data = await response.json();
      if (response.ok) showSuccess(await finishEntry(data.entry as CatalogEntry));
      else showRejection(response, data, attempted);
    } catch {
      settle();
      setError("Couldn't save this item. Check your connection and try again.");
    }
  }

  async function save(ownership: OwnershipStatus) {
    if (!selected) return;
    if (selected.ownedEntryId) {
      await post(ownership, `/api/catalog/${selected.ownedEntryId}/copies`, { copies, matchScans: true });
      return;
    }
    // A wishlist item has no physical copy yet, only a format to look for.
    const details = ownership === "OWNED" ? { copies } : { copies: [], wantedFormat: copies[0]?.format ?? null };
    await post(ownership, "/api/catalog", { ...selected, ownership, ...details });
  }

  async function addCopy() {
    if (existingEntry) await post("COPY", `/api/catalog/${existingEntry.id}/copies`, { copies });
  }

  function handleAnimationEnd(event: AnimationEvent<HTMLButtonElement>) {
    // The shake has finished (the spinner's spin never ends).
    if (event.target === event.currentTarget && state === "error") settle();
  }

  /** Props for one save button: only the one that was pressed shows a state. */
  function buttonProps(buttonAction: SaveAction) {
    return {
      state: action === buttonAction ? state : ("idle" as const),
      onAnimationEnd: handleAnimationEnd,
      "aria-disabled": (saving && action !== buttonAction) || undefined,
    };
  }

  return { state, saving, error, existingEntry, canAddCopy, save, addCopy, reset, buttonProps };
}
