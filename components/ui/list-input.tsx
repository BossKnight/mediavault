import { type KeyboardEvent, useId, useRef, useState } from "react";
import { X } from "@/components/ui/icons";

interface ListInputProps {
  label: string;
  values: string[];
  // Such as "Add an author".
  placeholder: string;
  maxItems: number;
  maxLength: number;
  hint?: string;
  // Offered while typing. Anything else can be typed too.
  suggestions?: readonly string[];
  onChange: (values: string[]) => void;
}

const isListed = (values: string[], value: string) =>
  values.some((listed) => listed.toLowerCase() === value.toLowerCase());

/** A list of short texts, such as names: each can be removed, and Enter or leaving the field adds what was typed. */
export function ListInput({
  label,
  values,
  placeholder,
  maxItems,
  maxLength,
  hint,
  suggestions,
  onChange,
}: ListInputProps) {
  const baseId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");

  function add() {
    const value = text.trim();
    setText("");
    if (value && !isListed(values, value)) onChange([...values, value]);
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add();
  }

  function remove(value: string) {
    onChange(values.filter((listed) => listed !== value));
    // The pressed button goes away with its text; keep focus in the field.
    inputRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={baseId} className="font-medium text-surface-foreground">
        {label}
      </label>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-accent has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background">
        {values.map((value) => (
          <span
            key={value}
            className="flex min-w-0 max-w-full items-center rounded-md bg-accent-muted pl-2 text-accent-muted-foreground"
          >
            <span className="min-w-0 break-words py-0.5">{value}</span>
            <button
              type="button"
              aria-label={`Remove ${value}`}
              onClick={() => remove(value)}
              className="focus-ring flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-surface-raised hover:text-surface-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          id={baseId}
          value={text}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={values.length >= maxItems}
          autoComplete="off"
          enterKeyHint="done"
          list={suggestions && `${baseId}-suggestions`}
          aria-describedby={hint ? `${baseId}-hint` : undefined}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={add}
          className="h-7 min-w-32 flex-1 bg-transparent px-1 text-surface-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
        />
        {suggestions && (
          <datalist id={`${baseId}-suggestions`}>
            {suggestions
              .filter((suggestion) => !isListed(values, suggestion))
              .map((suggestion) => (
                <option key={suggestion} value={suggestion} />
              ))}
          </datalist>
        )}
      </div>
      {hint && (
        <p id={`${baseId}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
