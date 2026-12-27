import { FormField } from "@/components/ui/form-field";
import { MAX_PAGE_COUNT } from "@/types/media";

const MAX_DIGITS = String(MAX_PAGE_COUNT).length;
const TOO_MANY_PAGES = `Enter at most ${MAX_PAGE_COUNT.toLocaleString("en-US")} pages.`;

const readPageCount = (typed: string) => Number(typed.replace(/\D/g, "").slice(0, MAX_DIGITS)) || null;

interface PageCountFieldProps {
  value: number | null | undefined;
  placeholder?: string;
  onChange: (pageCount: number | null) => void;
}

/** How many pages a copy has, saying so when it's more than can be saved. */
export function PageCountField({ value, placeholder, onChange }: PageCountFieldProps) {
  return (
    <FormField
      label="Pages"
      inputMode="numeric"
      value={value?.toString() ?? ""}
      placeholder={placeholder}
      error={value && value > MAX_PAGE_COUNT ? TOO_MANY_PAGES : undefined}
      onChange={(event) => onChange(readPageCount(event.target.value))}
    />
  );
}
