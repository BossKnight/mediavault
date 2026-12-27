import { Star } from "@/components/ui/icons";

/** The user's own rating of a season or episode, small enough for a row. */
export function YourRating({ rating }: { rating: number | null }) {
  if (!rating) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
      <Star aria-hidden className="h-3.5 w-3.5 fill-accent text-accent" />
      <span className="sr-only">You rated it</span> {rating}{" "}
      <span className="sr-only">out of 5</span>
    </span>
  );
}
