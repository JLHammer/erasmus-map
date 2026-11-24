/*
 * idleSpin.ts: the globe turning slowly on its own when nobody is using the screen,
 * to draw passers-by in (the "Slow spin when idle" requirement).
 *
 * It starts IDLE_SPIN_DELAY_MS after the last touch on the screen (the map, a panel
 * or a button, but not the dock, whose switches work on their own: see
 * useTouchTracking), at full speed, and stops dead at the next touch. Switching it on in the dock starts it straight away,
 * without the wait, until the next touch. It turns west to east like the real Earth, so places
 * further west keep coming into view, and only the longitude changes: the latitude
 * stays where the visitor left it. When the spin stops, the globe stays where it got
 * to; it doesn't fly back.
 *
 * It only spins on the globe, with nothing expanded (the chips would swing round
 * the back with their pin), nothing flying or gliding, and never with reduced
 * motion. The dock's earth-lock switches it off (the idleSpin setting).
 *
 * CameraRig steps it every frame.
 */

import type { LatLng } from "../types/geo";
import { wrapLng } from "./geo";

/**
 * How long nobody may touch the screen before the globe starts turning. Long enough
 * that a visitor reading a panel or looking for a place isn't interrupted, short
 * enough that the screen is moving again before the next passer-by walks up.
 */
export const IDLE_SPIN_DELAY_MS = 30_000;

/** Full speed, in degrees of longitude per second: one turn every two minutes. */
export const IDLE_SPIN_DEG_PER_S = 3;

/** The parts of the map's state that decide whether it may spin. */
export interface SpinState {
  view: "globe" | "flat";
  morphProgress: number;
  isTouching: boolean;
  expandedLocationIds: readonly string[];
  returnTo: unknown;
  flickVelocity: { x: number; y: number };
}

/** True when the map is resting on the globe with nothing going on, so it may spin. */
export function maySpin(s: SpinState) {
  return (
    s.view === "globe" &&
    s.morphProgress === 0 &&
    !s.isTouching &&
    s.expandedLocationIds.length === 0 &&
    s.returnTo === null &&
    s.flickVelocity.x === 0 &&
    s.flickVelocity.y === 0
  );
}

/**
 * performance.now() at which the spin starts: IDLE_SPIN_DELAY_MS after the last
 * touch, or right when it was switched on (`switchedOnAt`), as long as nothing has
 * been touched since. A touch after that brings the usual wait back.
 */
export function spinStartsAt(lastTouchAt: number, switchedOnAt: number | null) {
  const afterIdle = lastTouchAt + IDLE_SPIN_DELAY_MS;
  return switchedOnAt !== null && switchedOnAt >= lastTouchAt
    ? Math.min(afterIdle, switchedOnAt)
    : afterIdle;
}

/**
 * The spin's speed in degrees per second, `sinceStartMs` after it started (see
 * spinStartsAt): 0 before, full speed from the start. It's slow enough not to jolt,
 * and an ease-in made it look stuck for the first seconds. As the start is worked
 * out from the last touch, a touch drops it straight back to 0.
 */
export function idleSpinSpeed(sinceStartMs: number) {
  return sinceStartMs >= 0 ? IDLE_SPIN_DEG_PER_S : 0;
}

/** The centre `dt` seconds of spin later: further west, at the same latitude. */
export function spinCenter(center: LatLng, speedDegPerS: number, dt: number): LatLng {
  return { lat: center.lat, lng: wrapLng(center.lng - speedDegPerS * dt) };
}
