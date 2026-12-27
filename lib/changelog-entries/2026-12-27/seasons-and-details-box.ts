import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      new: [
        "“Hide details” gives titles the full width on a large screen. Details then slide in when you open a title.",
        "On phones, the view switch and Add item sit beside the search, so titles start higher.",
      ],
    },
    TV: { new: ["List view shows which seasons you own."] },
  },
};
