import type { Completeness, GameCopyDetails } from "@/types/media";

export const GAME_REGIONS = [
  "North America",
  "Europe",
  "Japan",
  "Australia",
  "Asia",
  "Korea",
  "China",
  "Latin America",
  "Region free",
] as const;

export const COMPLETENESS_LABELS: Record<Completeness, string> = {
  LOOSE: "Loose",
  CIB: "CIB",
  NEW: "New",
};

type Contents = Omit<GameCopyDetails, "region">;

/** A complete or new copy has its box and manual, and a loose one has neither. */
export function withCompleteness(contents: Contents, completeness: Completeness | null): Contents {
  if (completeness === null) return { ...contents, completeness };
  const isWhole = completeness !== "LOOSE";
  return { completeness, hasBox: isWhole, hasManual: isWhole };
}

/** Changes the box or manual, dropping a completeness they no longer fit. */
export function withContents(contents: Contents, change: Partial<Pick<Contents, "hasBox" | "hasManual">>): Contents {
  const { completeness, hasBox, hasManual } = { ...contents, ...change };
  if (hasBox && hasManual) return { completeness: completeness === "NEW" ? "NEW" : "CIB", hasBox, hasManual };
  const isLoose = completeness === "LOOSE" && !hasBox && !hasManual;
  return { completeness: isLoose ? "LOOSE" : null, hasBox, hasManual };
}

/** "Complete in box · North America", from whatever is recorded. */
export function describeGameCopy({ completeness, hasBox, hasManual, region }: Partial<GameCopyDetails>): string {
  const whole = completeness === "CIB" ? "Complete in box" : completeness && COMPLETENESS_LABELS[completeness];
  const parts = whole ? [whole] : [hasBox && "Has box", hasManual && "Has manual"];
  return [...parts, region].filter(Boolean).join(" · ");
}
