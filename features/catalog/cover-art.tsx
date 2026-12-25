import { Book, Comic, Film, Gamepad, Tv } from "@/components/ui/icons";
import { hueFromString } from "@/lib/hash";
import type { MediaType } from "@/types/media";
import { cn } from "@/lib/utils";

const MEDIA_ICONS: Record<MediaType, typeof Film> = {
  MOVIE: Film,
  TV: Tv,
  GAME: Gamepad,
  BOOK: Book,
  COMIC: Comic,
  MANGA: Comic,
};

// Skipped when picking initials so e.g. "Game of Thrones" reads as "GT",
// not "GO", since a short function word rarely carries a title's identity.
const INITIALS_STOPWORDS = new Set(["a", "an", "and", "of", "the"]);

interface CoverArtProps {
  id: string;
  title: string;
  mediaType: MediaType;
  // "large" names the title; "small" suits a thumbnail, with initials alone.
  size?: "large" | "small";
  className?: string;
}

/**
 * Generated stand-in cover art for a title with no poster on file, whether
 * because the metadata provider doesn't have one or no API key is
 * configured. Every title gets a deterministic two-tone card instead: a hue
 * derived from its id, and its name or initials.
 */
export function CoverArt({ id, title, mediaType, size = "large", className }: CoverArtProps) {
  const hue = hueFromString(id);
  const Icon = MEDIA_ICONS[mediaType];
  const initials = title
    .split(/\s+/)
    .filter((word) => /[a-z0-9]/i.test(word))
    .filter((word) => !INITIALS_STOPWORDS.has(word.toLowerCase()))
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

  return (
    <div
      className={cn("relative flex items-center justify-center overflow-hidden", className)}
      style={{
        background: `linear-gradient(155deg, hsl(${hue} 38% 30%), hsl(${hue} 46% 16%))`,
      }}
      aria-hidden
    >
      <div
        className="absolute inset-0 opacity-20 mix-blend-overlay"
        style={{
          backgroundImage:
            "repeating-linear-gradient(115deg, transparent 0 10px, rgba(255,255,255,0.5) 10px 11px)",
        }}
      />
      <span
        className={cn(
          "select-none font-semibold tracking-tight text-white/90",
          size === "small" ? "text-sm" : "line-clamp-5 px-2 text-center text-sm [overflow-wrap:anywhere]",
        )}
        style={{ textShadow: "0 1px 12px rgba(0,0,0,0.35)" }}
      >
        {size === "small" ? initials || "?" : title}
      </span>
      {size === "large" && (
        <Icon className="absolute bottom-2 right-2 h-4 w-4 text-white/70" strokeWidth={2} />
      )}
    </div>
  );
}
