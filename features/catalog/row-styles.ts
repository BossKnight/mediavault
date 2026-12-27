/** What the list and the table share, so rows look and respond the same in every section. */
export const ROW_STATES =
  "group cursor-pointer border-b border-border/40 transition-colors last:border-0 hover:bg-surface-raised active:bg-accent-muted";

/** The title in a row, which is the row's button. */
export const ROW_TITLE =
  "focus-ring rounded text-left font-medium text-surface-foreground underline-offset-2 group-hover:text-accent group-hover:underline";

/** On the row's first cell, so the open title isn't marked by its tint alone. */
export const SELECTED_EDGE = "shadow-[inset_3px_0_0_hsl(var(--accent))]";
