/** The ratings the ESRB prints on game boxes, youngest first. K-A became E in 1998. */
export const ESRB_RATINGS = ["EC", "K-A", "E", "E10+", "T", "M", "AO"] as const;

export type EsrbRating = (typeof ESRB_RATINGS)[number];

const RATINGS_BY_NAME: Record<string, EsrbRating> = {
  "early childhood": "EC",
  "kids to adults": "K-A",
  everyone: "E",
  "everyone 10+": "E10+",
  teen: "T",
  mature: "M",
  "mature 17+": "M",
  "adults only": "AO",
  "adults only 18+": "AO",
};

/** The rating a provider means by "Everyone 10+" or "E10+". Null for one not on a box, such as "Rating Pending". */
export function toEsrbRating(name: string | null | undefined): EsrbRating | null {
  const wanted = name?.trim().toLowerCase() ?? "";
  return ESRB_RATINGS.find((rating) => rating.toLowerCase() === wanted) ?? RATINGS_BY_NAME[wanted] ?? null;
}
