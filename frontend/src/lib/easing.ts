/*
 * easing.ts: easing curves, turning linear progress (0 to 1) into eased progress.
 */

/**
 * Slow at both ends and quick in the middle: the camera flights' ease (viewSwitch.ts).
 * The morph itself uses the gentler easeInOutSine, through easedMorph (morph.ts).
 */
export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/** Quick from the start and slowing down to a stop, e.g. for a marker growing in. */
export function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

/**
 * A gentler ease than easeInOutCubic: it gets going sooner and settles sooner, so
 * the unfold starts right after the tap instead of seeming to hesitate.
 */
export function easeInOutSine(t: number) {
  return (1 - Math.cos(Math.PI * t)) / 2;
}
