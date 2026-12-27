// Apart from the vault itself, so the loading page needn't download that.

/** How wide the vault and wishlist pages get: room for the titles below and 44rem of details. */
export const VAULT_WIDTH = "max-w-6xl xl:max-w-[115rem]";

/**
 * Controls, titles, details. The titles stop growing once their covers are a
 * comfortable size, so all the width left over goes to the details, where it
 * saves scrolling. Each limit goes with a number of covers per row in COVER_GRID.
 */
export const COLUMNS_WITH_DETAILS =
  "xl:grid-cols-[13rem_minmax(0,36rem)_minmax(25rem,1fr)] 2xl:grid-cols-[13rem_minmax(0,43rem)_minmax(25rem,1fr)] 3xl:grid-cols-[13rem_minmax(0,51rem)_minmax(25rem,1fr)]";

export const COLUMNS_WITHOUT_DETAILS = "xl:grid-cols-[13rem_minmax(0,1fr)]";
