// Half a second. Rows near the entry are only drawn once it's on screen, and
// can turn out taller than the space kept for them, which would push it away.
const FRAMES_TO_SETTLE = 30;

/** Scrolls a list to one of its entries and moves the keyboard there. */
export function showEntryInList(entryId: string) {
  let framesLeft = FRAMES_TO_SETTLE;
  let isFocused = false;

  function holdInPlace() {
    // The list and the table can both be on the page, with one of them hidden.
    const items = document.querySelectorAll<HTMLElement>(`[data-entry-id="${CSS.escape(entryId)}"]`);
    const item = [...items].find((element) => element.getClientRects().length > 0);
    item?.scrollIntoView({ block: "start" });
    // It has no button to focus until it's drawn.
    const button = item?.matches("button") ? item : item?.querySelector<HTMLElement>("button:not([title=Edit])");
    if (button && !isFocused) {
      button.focus({ preventScroll: true });
      isFocused = true;
    }
    framesLeft -= 1;
    if (framesLeft > 0) requestAnimationFrame(holdInPlace);
  }

  holdInPlace();
}
