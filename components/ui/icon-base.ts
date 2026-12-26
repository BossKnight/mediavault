import type { SVGProps } from "react";

export type IconProps = SVGProps<SVGSVGElement>;

/** What every icon shares. */
export const iconBase = {
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};
