// These count columns from the space they're given, not the window's width. The
// same details show in a panel, a drawer and a page of their own, so a wide
// window says nothing about how much room they have. `min(100%, ...)` keeps a
// single column from overflowing a very narrow phone.

/** Short facts beside the cover. */
export const FACT_COLUMNS = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,8rem),1fr))] gap-x-4 gap-y-3";

/** Lists that pair up, such as cast and crew. A list with nothing beside it takes the whole width, and two empty ones leave no gap. */
export const PAIRED_LISTS = "grid empty:hidden grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] items-start gap-5";
