import { useRef, type RefObject } from "react";
import { Search, X } from "@/components/ui/icons";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  "aria-label": string;
  // Says which search it clears where a page has more than one.
  clearLabel?: string;
  // Smaller on wide screens, for the narrow sidebar.
  compact?: boolean;
  autoFocus?: boolean;
  // For a caller that also focuses or selects the field itself.
  ref?: RefObject<HTMLInputElement | null>;
}

/** A search field with an X that clears it. */
export function SearchInput({ value, onChange, clearLabel = "Clear search", compact = false, ref, ...inputProps }: SearchInputProps) {
  const ownRef = useRef<HTMLInputElement>(null);
  const inputRef = ref ?? ownRef;

  function clear() {
    onChange("");
    // The button disappears once the field is empty, which would leave keyboard users with nothing focused.
    inputRef.current?.focus();
  }

  return (
    <div className="relative">
      <Search
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground",
          compact ? "left-2.5 h-3.5 w-3.5" : "left-3 h-4 w-4",
        )}
      />
      {/* Not type="search", because some browsers would draw a second X of their own. The right padding is always
          there, so text doesn't shift when the button appears. */}
      <Input
        {...inputProps}
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={compact ? "pl-8 pr-10 xl:h-8 xl:pr-8 xl:text-xs" : "pl-9 pr-10"}
      />
      {/* As tall as the field, so it's easy to tap. Its focus ring stays inside so it doesn't cover the field's edge. */}
      {value !== "" && (
        <button
          type="button"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={clear}
          className={cn(
            "focus-ring absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-surface-foreground focus-visible:ring-inset focus-visible:ring-offset-0",
            compact && "xl:w-8",
          )}
        >
          <X className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />
        </button>
      )}
    </div>
  );
}
