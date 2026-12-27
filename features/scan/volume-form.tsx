import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseVolumeList } from "@/lib/volumes";

interface VolumeFormProps {
  title: string;
  // While titles are being added.
  isLocked: boolean;
  onSubmit: (volumes: number[]) => void;
}

/** Asks which volume a scanned manga is, when its barcode only led to the series. */
export function VolumeForm({ title, isLocked, onSubmit }: VolumeFormProps) {
  const [typed, setTyped] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);
  const inputId = useId();
  const errorId = useId();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const volumes = parseVolumeList(typed.trim());
    if (volumes?.length) onSubmit(volumes);
    else setIsInvalid(true);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        Which volume is it?
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setIsInvalid(false);
          }}
          placeholder="e.g. 1"
          autoComplete="off"
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
          className="w-28"
        />
        <Button type="submit" size="sm" disabled={isLocked || !typed.trim()} aria-label={`Use ${title}`}>
          Use this
        </Button>
      </div>
      {isInvalid && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          Type a volume number, such as 4, or a range, such as 1-3.
        </p>
      )}
    </form>
  );
}
