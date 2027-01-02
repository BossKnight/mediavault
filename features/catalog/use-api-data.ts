import { useCallback, useEffect, useState } from "react";

export type ApiDataState<Data> = { status: "loading" } | { status: "error" } | { status: "ready"; data: Data };

/** Loads what a list leaves out to stay light. A changed `version`, or `reload`, loads it again, showing the earlier data meanwhile. */
export function useApiData<Data>(url: string, version?: unknown): ApiDataState<Data> & { reload: () => void } {
  const [state, setState] = useState<ApiDataState<Data>>({ status: "loading" });
  const [reloads, setReloads] = useState(0);
  const reload = useCallback(() => {
    // A failure has no data to keep showing, so trying again shows that it's loading.
    setState((current) => (current.status === "error" ? { status: "loading" } : current));
    setReloads((count) => count + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`${url} failed to load with status ${response.status}`);
        setState({ status: "ready", data: (await response.json()) as Data });
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      }
    }

    void load();
    return () => controller.abort();
  }, [url, version, reloads]);

  return { ...state, reload };
}
