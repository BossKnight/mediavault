import type { MediaItem } from "@prisma/client";
import type { ScreenDetails, ShownScreenDetails } from "@/types/media";

/** The columns to store. Leaves out what the provider doesn't say, so a refresh keeps what's there. */
export function screenData(screen?: ScreenDetails): Partial<ScreenDetails> {
  if (!screen) return {};
  const isKnown = (value: ScreenDetails[keyof ScreenDetails]) => (Array.isArray(value) ? value.length > 0 : value !== null);
  return Object.fromEntries(Object.entries(screen).filter(([, value]) => isKnown(value)));
}

export const shownScreenDetails = (item: Pick<MediaItem, keyof ShownScreenDetails>): ShownScreenDetails => ({
  runtimeMinutes: item.runtimeMinutes,
  studios: item.studios,
  certification: item.certification,
  backdropUrl: item.backdropUrl,
  showStatus: item.showStatus,
});
