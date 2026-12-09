/*
 * fade.ts: the quick fade when a layer of the map is switched on or off in the dock.
 *
 * A cut reads as a flicker, as the finger and the eyes are down at the dock and the
 * change is all over the map. A short fade shows what came or went. Only the opacity
 * changes, and it starts in the same frame as the tap. Any longer than about 0.3 s
 * and the switches would start to feel slow. Going is a little quicker than coming:
 * what's been switched off should get out of the way.
 *
 * Each layer steps its own fade every frame with the useFade hook.
 */

export const FADE_IN_SECONDS = 0.2;
export const FADE_OUT_SECONDS = 0.15;

/**
 * Longest step one frame may take, so a slow frame (e.g. a layer's first) doesn't skip
 * the fade.
 */
const MAX_FADE_STEP_SECONDS = 0.05;

/**
 * Moves a fade value (0–1) towards `target` (0 or 1) by one frame of `dt` seconds,
 * taking `seconds` from end to end.
 */
export function fadeToward(current: number, target: number, dt: number, seconds: number) {
  const step = dt / seconds;
  return target > current ? Math.min(target, current + step) : Math.max(target, current - step);
}

/**
 * A layer's fade `dt` seconds later, towards 1 when it's on and 0 when it's off.
 * Switched again halfway, it turns back from where it got to. Straight to the end
 * when `instant` (the `reduceMotion` setting).
 */
export function stepFade(current: number, on: boolean, dt: number, instant: boolean) {
  const target = on ? 1 : 0;
  if (instant) return target;
  return fadeToward(
    current,
    target,
    Math.min(dt, MAX_FADE_STEP_SECONDS),
    on ? FADE_IN_SECONDS : FADE_OUT_SECONDS,
  );
}
