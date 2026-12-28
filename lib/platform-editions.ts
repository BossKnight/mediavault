import { squashedTitle } from "@/lib/comparable-title";
import { readPlatformEdition } from "@/lib/product-name";
import { platformName } from "@/types/media";

/** What a game's version for one platform can be called: "Minecraft: Wii U Edition", "Super Smash Bros. for Wii U". */
export function editionTitles(title: string, platform: string): Set<string> {
  const spellings = [platform, platformName(platform), `New ${platformName(platform)}`];
  const titles = spellings.flatMap((name) => [`${title} ${name}`, `${title} for ${name}`, `${title} ${name} Edition`]);
  return new Set(titles.map(squashedTitle));
}

/** "Minecraft: PS3 Edition" as catalogs write it, "Minecraft: PlayStation 3 Edition". Other titles stay as they are. */
export const spelledOutEdition = (title: string) => readPlatformEdition(title)?.title ?? title;
