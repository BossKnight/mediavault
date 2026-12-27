/**
 * The most a single page or API route may need on the server, in MB (1,000,000
 * bytes) before compression. Prisma's native engine is about 18 MB of it. To
 * accept more on purpose, raise this number in the pull request that needs it,
 * and say why there.
 */
const FUNCTION_LIMIT_MB = 40;

const LARGEST_FILES_SHOWN = 5;

export interface TracedFile {
  path: string;
  bytes: number;
}

export interface TracedRoute {
  route: string;
  files: TracedFile[];
}

const formatMb = (bytes: number) => `${(bytes / 1_000_000).toFixed(1)} MB`;
const totalBytes = ({ files }: TracedRoute) => files.reduce((total, file) => total + file.bytes, 0);

export function reportFunctionSize(
  routes: TracedRoute[],
  limitMb = FUNCTION_LIMIT_MB,
): { passed: boolean; message: string } {
  const [largest] = [...routes].sort((a, b) => totalBytes(b) - totalBytes(a));
  // An empty build would otherwise pass without anything being measured.
  if (!largest || totalBytes(largest) === 0) {
    return { passed: false, message: "No server functions were found. Run `npm run build` first." };
  }

  const size = totalBytes(largest);
  const summary = `The largest server function is ${largest.route} at ${formatMb(size)}. The limit is ${limitMb} MB.`;
  if (size <= limitMb * 1_000_000) return { passed: true, message: summary };

  const largestFiles = [...largest.files]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, LARGEST_FILES_SHOWN)
    .map((file) => `  ${formatMb(file.bytes)}  ${file.path}`);
  return {
    passed: false,
    message: [
      summary,
      "Largest files:",
      ...largestFiles,
      "Leave out files the server never loads with outputFileTracingExcludes in next.config.mjs.",
      "If the increase is intended, raise FUNCTION_LIMIT_MB in scripts/function-size-report.ts and say why in the pull request.",
    ].join("\n"),
  };
}
