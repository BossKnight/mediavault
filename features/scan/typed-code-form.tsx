import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IsbnXButton } from "@/features/catalog/isbn-x-button";

interface TypedCodeFormProps {
  submitLabel: string;
  // Whether the number was used, so the field can be emptied for the next.
  onSubmit: (typed: string) => Promise<boolean>;
}

/** A barcode typed by hand, for when the camera can't read it. */
export function TypedCodeForm({ submitLabel, onSubmit }: TypedCodeFormProps) {
  const [typedCode, setTypedCode] = useState("");
  const codeId = useId();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (await onSubmit(typedCode)) setTypedCode("");
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-1.5">
      <label htmlFor={codeId} className="text-sm font-medium text-surface-foreground">
        Or type the number
      </label>
      <div className="flex gap-2">
        <Input
          id={codeId}
          value={typedCode}
          onChange={(event) => setTypedCode(event.target.value)}
          inputMode="numeric"
          autoComplete="off"
          className="flex-1"
        />
        <IsbnXButton code={typedCode} onAdd={setTypedCode} />
        <Button type="submit" variant="secondary" disabled={!typedCode.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
