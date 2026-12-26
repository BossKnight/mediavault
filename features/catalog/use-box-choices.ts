import { useState } from "react";
import { loadBoxChoices } from "@/features/catalog/entry-requests";
import type { BoxChoices } from "@/types/media";

/** A game's boxes to choose from, looked up once asked for. */
export function useBoxChoices(entryId: string) {
  const [choices, setChoices] = useState<BoxChoices[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setIsLoading(true);
    setError(null);
    const result = await loadBoxChoices(entryId);
    setIsLoading(false);
    if (result.error !== undefined) setError(result.error);
    else setChoices(result.choices);
  }

  return { choices, isLoading, error, load };
}
