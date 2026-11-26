/*
 * idleSpin.ts: the globe turning slowly on its own when nobody is using the screen,
 * to draw passers-by in (the "Slow spin when idle" requirement).
 *
 * It starts IDLE_SPIN_DELAY_MS after the last touch on the screen (the map, a panel
 * or a button, but not the docks or the two sliders, which work on their own, nor the
 * touch that folds the docks away: see useTouchTracking), at full speed, and stops dead
 * at the next touch. Switching it on in the dock starts it straight away,
 * without the wait, until the next touch. It turns west to east like the real Earth, so places
 * further west keep coming into view. When the spin stops, the globe stays where it
 * got to; it doesn't fly back.
 *
 * Meanwhile the latitude eases to where the sun passes just above the globe on every
 * turn (spinLatitude). From Aalborg's latitude the camera looks too steeply down for
 * the sun or moon ever to be on the screen. The globe stays upright, so it still
 * turns straight sideways.
 *
 * It only spins on the globe, with nothing expanded (the chips would swing round
 * the back with their pin), nothing flying or gliding, and never with reduced
 * motion. The dock's spin switch turns it off (the idleSpin setting).
 *
 * CameraRig steps it every frame.
 */

import type { LatLng } from "../types/geo";
import { wrapLng } from "./geo";
import { subsolarPoint } from "./sun";

/**
 * How long nobody may touch the screen before the globe starts turning. Short, so the
 * screen is soon moving again for the next passer-by. A visitor reading about an
 * expanded location isn't interrupted: it never spins then (maySpin).
 */
export const IDLE_SPIN_DELAY_MS = 10_000;

/** Full speed, in degrees of longitude per second: one turn every two minutes. */
export const IDLE_SPIN_DEG_PER_S = 3;

/**
 * How far above the middle of the globe the sun passes during the spin, in degrees as
 * seen from the camera. At the default zoom the globe's edge is at 19.5° and the
 * screen's top edge at 22.5°, so the sun passes right above the globe.
 */
const SUN_ABOVE_CENTRE_DEG = 20;

/** How quickly the latitude eases over: the time constant, so about 95 % there after three. */
const LATITUDE_EASE_S = 3;
/** The easing itself fades in over this long, so the globe doesn't jolt when the spin starts. */
const LATITUDE_RAMP_S = 2;

/**
 * Marks something in the page whose touches don't count as using the screen
 * (useTouchTracking), and so don't stop the spin: the sliders (ui/Slider.tsx).
 */
export const SPIN_IGNORE_ATTRIBUTE = "data-spin-ignore";

/** The parts of the map's state that decide whether it may spin. */
export interface SpinState {
  view: "globe" | "flat";
  morphProgress: number;
  isTouching: boolean;
  /** The finger down is the one that closed the docks, which doesn't stop the spin. */
  closingTouch: boolean;
  expandedLocationIds: readonly string[];
  returnTo: unknown;
  flickVelocity: { x: number; y: number };
}

/** True when the map is resting on the globe with nothing going on, so it may spin. */
export function maySpin(s: SpinState) {
  return (
    s.view === "globe" &&
    s.morphProgress === 0 &&
    (!s.isTouching || s.closingTouch) &&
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

/**
 * The latitude the spin eases to. The camera looks through the globe's centre, at the
 * opposite latitude on the far side; the sun shows above the globe when it stands
 * SUN_ABOVE_CENTRE_DEG north of that. So it follows the season, from about 43° N in
 * December to 3° S in June.
 */
export function spinLatitude(date: Date) {
  return SUN_ABOVE_CENTRE_DEG - subsolarPoint(date).lat;
}

/**
 * The centre `dt` seconds of spin later: further west, and closer to the latitude
 * `targetLat` (see spinLatitude). `spunForS` is how long this spin has lasted.
 */
export function spinCenter(
  center: LatLng,
  speedDegPerS: number,
  dt: number,
  targetLat: number,
  spunForS: number,
): LatLng {
  const ramp = Math.min(1, spunForS / LATITUDE_RAMP_S);
  const step = 1 - Math.exp((-dt * ramp) / LATITUDE_EASE_S);
  return {
    lat: center.lat + (targetLat - center.lat) * step,
    lng: wrapLng(center.lng - speedDegPerS * dt),
  };
}
