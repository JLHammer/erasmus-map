/*
 * WavesOffIcon: Lucide's `waves` with a slash across it, for the dock's coastlines
 * switch. Lucide has no "waves-off", so it's made here in the same style as its other
 * "-off" icons: the slash cuts a gap through the lines it crosses.
 *
 * The waves are Lucide's own paths (ISC, see the Credits), drawn with Lucide's
 * defaults, so it sits beside the other icons without standing out.
 */

import { useId, type SVGProps } from "react";

interface WavesOffIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** The slash, corner to corner, as in Lucide's "-off" icons. */
const SLASH = "m2 2 20 20";

export function WavesOffIcon({ size = 24, ...props }: WavesOffIconProps) {
  const maskId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" stroke="none" />
        {/* The gap round the slash: wider than the slash, so the waves stop short of it. */}
        <path d={SLASH} stroke="black" strokeWidth={6} />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path d="M2 12q2.5 2 5 0t5 0 5 0 5 0" />
        <path d="M2 19q2.5 2 5 0t5 0 5 0 5 0" />
        <path d="M2 5q2.5 2 5 0t5 0 5 0 5 0" />
      </g>
      <path d={SLASH} />
    </svg>
  );
}
