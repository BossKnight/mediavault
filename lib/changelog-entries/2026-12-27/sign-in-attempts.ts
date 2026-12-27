import type { ChangelogChange } from "@/lib/changelog";

export const change: ChangelogChange = {
  sections: {
    APP: {
      new: ["If sign-in is paused after too many tries, resetting your password lets you back in right away."],
    },
  },
};
