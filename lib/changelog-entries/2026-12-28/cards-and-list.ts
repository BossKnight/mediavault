import type { ChangelogChange } from "@/lib/changelog";

const CARDS_IN_PLACE = "Your vault shows this section as Cards or a List. Thumbnails is gone from here, and Cards opens in its place.";

export const change: ChangelogChange = {
  sections: {
    BOOK: { new: [CARDS_IN_PLACE] },
    COMIC: { new: [CARDS_IN_PLACE] },
    MANGA: { new: [CARDS_IN_PLACE] },
  },
};
