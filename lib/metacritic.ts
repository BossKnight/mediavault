import { z } from "zod";
import { canonicalPlatform } from "@/lib/platforms";
import type { PlatformScore } from "@/types/media";

const storedScoresSchema = z.array(z.object({ platform: z.string(), score: z.number() })).catch([]);

interface StoredScores {
  metacriticScores: unknown;
  metacriticScore: number | null;
}

/** A game's Metacritic scores for these platforms. A game's versions can differ widely, so the others are left out. */
function scoresOnPlatforms(scores: PlatformScore[], platforms: string[]): PlatformScore[] {
  const wanted = new Set(platforms.map(canonicalPlatform));
  return scores.filter(({ platform }) => wanted.has(platform));
}

/** The scores to show. The overall one only stands in when no platform has its own, since it can be another version's. */
export function shownScores({ metacriticScores, metacriticScore }: StoredScores, platforms: string[]) {
  const scores = storedScoresSchema.parse(metacriticScores);
  return {
    metacriticScores: scoresOnPlatforms(scores, platforms),
    overallMetacriticScore: scores.length === 0 ? metacriticScore : null,
  };
}
