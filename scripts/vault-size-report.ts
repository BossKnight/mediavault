/**
 * The most compressed JavaScript a first visit to the vault may download, in
 * KB (1,000 bytes). To accept a larger page on purpose, raise this number in
 * the pull request that needs it, and say why there.
 */
export const VAULT_JS_LIMIT_KB = 190;

const LARGEST_FILES_SHOWN = 5;

export interface DownloadedScript {
  url: string;
  bytes: number;
}

const formatKb = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`;

export function reportVaultSize(
  scripts: DownloadedScript[],
  limitKb = VAULT_JS_LIMIT_KB,
): { passed: boolean; message: string } {
  const totalBytes = scripts.reduce((total, script) => total + script.bytes, 0);
  if (totalBytes === 0) {
    return { passed: false, message: "The vault downloaded no JavaScript, so its size could not be checked." };
  }

  const limitBytes = limitKb * 1000;
  const summary = `A first visit to the vault downloads ${formatKb(totalBytes)} of JavaScript. The limit is ${limitKb} KB.`;
  if (totalBytes <= limitBytes) return { passed: true, message: summary };

  const largest = [...scripts]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, LARGEST_FILES_SHOWN)
    .map((script) => `  ${formatKb(script.bytes)}  ${script.url}`);
  return {
    passed: false,
    message: [
      `${summary} That is ${formatKb(totalBytes - limitBytes)} over.`,
      "Largest files:",
      ...largest,
      "Look for a library that browser code now imports, or a dialog that loads before it is opened.",
      "If the increase is intended, raise VAULT_JS_LIMIT_KB in scripts/vault-size-report.ts and say why in the pull request.",
    ].join("\n"),
  };
}
