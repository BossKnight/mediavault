import type { ChangelogChange } from "@/lib/changelog";

const PHOTOS =
  "Cast and crew have a photo beside each name, or their initials when there’s no photo. A job several people shared lists their names only. Photos arrive with the daily check over the next few days.";

export const change: ChangelogChange = {
  headline: "Cast and crew photos",
  sections: { MOVIE: { new: [PHOTOS] }, TV: { new: [PHOTOS] } },
};
