import { z } from "zod";
import { canonicalPlatform } from "@/lib/platforms";
import type { PlatformScore } from "@/types/media";

const storedScoresSchema = z.array(z.object({ platform: z.string(), score: z.number() })).catch([]);

/** A game's Metacritic scores for these platforms. A game's versions can differ widely, so the others are left out. */
export function scoresOnPlatforms(stored: unknown, platforms: string[]): PlatformScore[] {
  const wanted = new Set(platforms.map(canonicalPlatform));
  return storedScoresSchema.parse(stored).filter(({ platform }) => wanted.has(platform));
}
