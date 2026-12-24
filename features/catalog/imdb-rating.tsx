import { Star } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/** An IMDb score out of 10, such as "8.0". */
export function ImdbRating({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", className)}>
      <Star className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">IMDb rating </span>
      {rating.toFixed(1)}
    </span>
  );
}
