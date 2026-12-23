import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface ToggleChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  pressed: boolean;
}

/** A pill that turns one choice on or off. */
export function ToggleChip({ pressed, className, ...props }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "focus-ring inline-flex h-10 min-w-10 items-center justify-center rounded-full border px-3 text-sm font-medium tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:min-w-8",
        pressed
          ? "border-accent bg-accent-muted text-accent-muted-foreground"
          : "border-border text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
