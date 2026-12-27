// Fails when a page or API route would ship too many files to the server. It
// reads the lists Next.js writes during the build, which Vercel packages from.
//   npm run check:functions   (needs `npm run build` first)
import { globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { type TracedRoute, reportFunctionSize } from "./function-size-report";

const APP_BUILD_FOLDER = ".next/server/app";
const TRACE_SUFFIX = ".js.nft.json";

function readTrace(tracePath: string): TracedRoute {
  const { files } = JSON.parse(readFileSync(tracePath, "utf8")) as { files: string[] };
  return {
    route: `/${path.relative(APP_BUILD_FOLDER, tracePath).replace(TRACE_SUFFIX, "")}`,
    files: files
      .map((file) => path.resolve(path.dirname(tracePath), file))
      // A trace also lists links to package folders, whose files it lists separately.
      .filter((file) => statSync(file).isFile())
      .map((file) => ({ path: path.relative(process.cwd(), file), bytes: statSync(file).size })),
  };
}

const traces = globSync(`${APP_BUILD_FOLDER}/**/*${TRACE_SUFFIX}`);
const { passed, message } = reportFunctionSize(traces.map(readTrace));
if (passed) {
  console.log(message);
} else {
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Function size::${message.replaceAll("\n", "%0A")}` : message);
  process.exitCode = 1;
}
