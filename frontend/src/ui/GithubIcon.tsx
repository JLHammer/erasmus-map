/*
 * GithubIcon: Lucide's GitHub mark, beside the developer's GitHub name in the credits
 * panel. Lucide dropped its brand icons in version 1, so lucide-react no longer has it:
 * these are its paths from the last version that did (ISC licence).
 */

/** Its line width, in its own 24-unit drawing. */
const STROKE_WIDTH = 3;

interface GithubIconProps {
  size?: number;
  /** Draws a ring around the mark in the text colour, as thick as the mark's own lines. */
  ring?: boolean;
}

export function GithubIcon({ size = 20, ring = false }: GithubIconProps) {
  return (
    <svg
      aria-hidden="true"
      style={
        ring
          ? {
              flexShrink: 0,
              boxSizing: "content-box",
              padding: 4,
              border: `${(STROKE_WIDTH * size) / 24}px solid currentColor`,
              borderRadius: "50%",
            }
          : undefined
      }
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={STROKE_WIDTH}
      viewBox="0 0 24 24"
      width={size}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}
