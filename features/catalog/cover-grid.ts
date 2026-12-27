/** The columns of the thumbnail view. Apart from the tiles, so the loading page needn't download those. */
export const COVER_GRID =
  "grid grid-cols-3 gap-3 sm:grid-cols-4 sm:gap-4 md:grid-cols-5 lg:grid-cols-6 xl:group-data-[pane]/vault:grid-cols-4 2xl:group-data-[pane]/vault:grid-cols-5 3xl:grid-cols-10 3xl:group-data-[pane]/vault:grid-cols-6";

/** For boxes wider than they are tall, which would be tiny in the columns above. */
export const WIDE_COVER_GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:group-data-[pane]/vault:grid-cols-3 2xl:group-data-[pane]/vault:grid-cols-4";
/** For covers that keep their own shapes, at one height. */
export const COVER_ROWS = "flex flex-wrap gap-3 sm:gap-4";
