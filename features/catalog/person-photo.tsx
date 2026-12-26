import Image from "next/image";
import { useState } from "react";

/** The first letters of someone's first and last names. */
function initialsOf(name: string): string {
  const words = name.split(" ").filter(Boolean);
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  return ends.map((word) => Array.from(word ?? "")[0]).join("");
}

/** A small photo to go beside a person's name, or their initials when there's none. */
export function PersonPhoto({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false);
  const boxClass = "h-10 w-10 shrink-0 rounded-md";

  if (!url || failed) {
    return (
      <span
        aria-hidden="true"
        className={`${boxClass} flex items-center justify-center bg-accent-muted text-sm font-semibold text-accent-muted-foreground`}
      >
        {initialsOf(name)}
      </span>
    );
  }
  return (
    // Already the right size, so it skips Vercel's image quota.
    <Image
      src={url}
      alt=""
      width={40}
      height={40}
      unoptimized
      onError={() => setFailed(true)}
      className={`${boxClass} object-cover object-top`}
    />
  );
}
