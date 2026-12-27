import type { MediaItem, UserMediaProgress } from "@prisma/client";
import type { ScreenDetails, ShownScreenDetails } from "@/types/media";

/** The columns to store. Leaves out what the provider doesn't say, so a refresh keeps what's there. */
export function screenData(screen?: ScreenDetails): Partial<ScreenDetails> {
  if (!screen) return {};
  const isKnown = (value: ScreenDetails[keyof ScreenDetails]) => (Array.isArray(value) ? value.length > 0 : value !== null);
  return Object.fromEntries(Object.entries(screen).filter(([, value]) => isKnown(value)));
}

type ScreenCorrections = Pick<
  UserMediaProgress,
  | "runtimeOverride"
  | "studiosOverride"
  | "countriesOverride"
  | "languageOverride"
  | "ageRatingOverride"
  | "originalTitleOverride"
  | "taglineOverride"
  | "showStatusOverride"
>;

const shownScreenDetails = (item: Pick<MediaItem, keyof ShownScreenDetails>): ShownScreenDetails => ({
  runtimeMinutes: item.runtimeMinutes,
  studios: item.studios,
  certification: item.certification,
  backdropUrl: item.backdropUrl,
  showStatus: item.showStatus,
  countries: item.countries,
  language: item.language,
  originalTitle: item.originalTitle,
  tagline: item.tagline,
});

/** A movie or TV show's own details with the user's corrections in place, and what the provider says for each one corrected. */
export function correctScreenDetails(row: ScreenCorrections & { mediaItem: Pick<MediaItem, keyof ShownScreenDetails> }): {
  screen: ShownScreenDetails;
  automaticScreen: Partial<ShownScreenDetails>;
} {
  const automatic = shownScreenDetails(row.mediaItem);
  const corrected: Partial<ShownScreenDetails> = {
    ...(row.runtimeOverride && { runtimeMinutes: row.runtimeOverride }),
    ...(row.studiosOverride.length > 0 && { studios: row.studiosOverride }),
    ...(row.countriesOverride.length > 0 && { countries: row.countriesOverride }),
    ...(row.languageOverride && { language: row.languageOverride }),
    ...(row.ageRatingOverride && { certification: row.ageRatingOverride }),
    ...(row.originalTitleOverride && { originalTitle: row.originalTitleOverride }),
    ...(row.taglineOverride && { tagline: row.taglineOverride }),
    ...(row.showStatusOverride && { showStatus: row.showStatusOverride }),
  };
  const automaticScreen = Object.fromEntries(
    Object.entries(automatic).filter(([detail]) => detail in corrected),
  ) as Partial<ShownScreenDetails>;
  return { screen: { ...automatic, ...corrected }, automaticScreen };
}
