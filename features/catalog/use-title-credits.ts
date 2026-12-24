import { useEffect, useState } from "react";
import type { TitleCredits } from "@/types/media";

type CreditsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; credits: TitleCredits };

/** Loads an entry's cast and crew, which the lists leave out to stay light. */
export function useTitleCredits(entryId: string): CreditsState {
  const [state, setState] = useState<CreditsState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(`/api/catalog/${entryId}/credits`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Credits failed to load with status ${response.status}`);
        const { credits } = (await response.json()) as { credits: TitleCredits };
        setState({ status: "ready", credits });
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    void load();
    return () => controller.abort();
  }, [entryId]);

  return state;
}
