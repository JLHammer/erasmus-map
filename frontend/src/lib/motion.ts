/*
 * motion.ts: whether the screen should keep animation to a minimum.
 */

/**
 * True when reduced motion is turned on in the system settings. Read once at
 * start-up: the kiosk's setting doesn't change while it runs.
 */
export const REDUCED_MOTION =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
