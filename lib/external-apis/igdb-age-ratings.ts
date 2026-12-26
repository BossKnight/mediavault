import { type EsrbRating, toEsrbRating } from "@/lib/esrb-ratings";

/** A rating one board gave a game. Boards other than the ESRB are listed too. */
export interface IgdbAgeRating {
  organization?: { name: string };
  rating_category?: { rating: string };
}

export const AGE_RATING_FIELDS = ["age_ratings.organization.name", "age_ratings.rating_category.rating"];

export function findEsrbRating(ratings: IgdbAgeRating[] = []): EsrbRating | null {
  const rating = ratings.find(({ organization }) => organization?.name === "ESRB");
  return toEsrbRating(rating?.rating_category?.rating);
}
