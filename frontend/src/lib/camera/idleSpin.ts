/*
 * idleSpin.ts: the globe turning slowly on its own when nobody is using the screen,
 * to draw passers-by in (the "Slow spin when idle" requirement).
 *
 * It starts IDLE_SPIN_DELAY_MS after the last touch on the screen (the map, a panel
 * or a button, but not the docks or the two toggles, which work on their own, nor the
 * touch that folds the docks away: see useTouchTracking), at full speed, and stops dead
 * at the next touch. Switching it on with its button starts it straight away, without
 * the wait, until the next touch, and so does a tap on the button during the wait
 * (the button follows the spin itself, not the setting: ui/CameraControls.tsx) and
 * switching back from 2D to 3D with it on, once the globe has folded back. It turns
 * west to east like the real Earth, so places further west keep coming into view. When
 * the spin stops, the globe stays where it got to; it doesn't fly back.
 *
 * Meanwhile the latitude eases to where the sun passes just above the globe on every
 * turn (spinLatitude). From Aalborg's latitude the camera looks too steeply down for
 * the sun or moon ever to be on the screen. The globe stays upright, so it still
 * turns straight sideways.
 *
 * It only spins on the globe, with nothing expanded (the chips would swing round
 * the back with their pin), nothing flying or gliding, and never with reduced
 * motion. The spin button turns it off (the idleSpin setting), and a tap on it with a
 * location expanded collapses it so the globe can spin (mapStore's startSpin).
 *
 * CameraRig steps it every frame.
 */

import type { LatLng } from "../../types/geo";
import type { CameraState, InteractionState, MapUiState } from "../../types/map";
import { wrapLng } from "../map/geo";
import { subsolarPoint } from "../sky/sun";

/** The parts of the map's state that decide whether it may spin. */
export interface SpinState
  extends
    Pick<CameraState, "morphProgress" | "returnTo" | "flickVelocity">,
    Pick<MapUiState, "view" | "expandedLocationIds">,
    Pick<InteractionState, "touchingScene" | "closingTouch"> {}

/**
 * How long nobody may touch the screen before the globe starts turning. Short, so the
 * screen is soon moving again for the next passer-by. A visitor reading about an
 * expanded location isn't interrupted: it never spins then (maySpin).
 */
export const IDLE_SPIN_DELAY_MS = 10_000;

/** Full speed, in degrees of longitude per second: one turn every two minutes. */
export const IDLE_SPIN_DEG_PER_SECOND = 3;

/**
 * How far above the middle of the globe the sun passes during the spin, in degrees as
 * seen from the camera. At the default zoom the globe's edge is at 19.5° and the
 * screen's top edge at 22.5°, so the sun passes right above the globe.
 */
const SUN_ABOVE_CENTER_DEG = 20;

/** How quickly the latitude eases over: the time constant, so about 95 % there after three. */
const LATITUDE_EASE_SECONDS = 3;
/** The easing itself fades in over this long, so the globe doesn't jolt when the spin starts. */
const LATITUDE_RAMP_SECONDS = 2;

/** True when the map is resting on the globe with nothing going on, so it may spin. */
export function maySpin(s: SpinState) {
  return (
    s.view === "globe" &&
    s.morphProgress === 0 &&
    (!s.touchingScene || s.closingTouch) &&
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
export function spinStartsAt(sceneTouchAt: number, switchedOnAt: number | null) {
  const afterIdle = sceneTouchAt + IDLE_SPIN_DELAY_MS;
  return switchedOnAt !== null && switchedOnAt >= sceneTouchAt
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
  return sinceStartMs >= 0 ? IDLE_SPIN_DEG_PER_SECOND : 0;
}

/**
 * The latitude the spin eases to. The camera looks through the globe's centre, at the
 * opposite latitude on the far side; the sun shows above the globe when it stands
 * SUN_ABOVE_CENTER_DEG north of that. So it follows the season, from about 43° N in
 * December to 3° S in June.
 */
export function spinLatitude(date: Date) {
  return SUN_ABOVE_CENTER_DEG - subsolarPoint(date).lat;
}

/**
 * The centre `dt` seconds of spin later: further west, and closer to the latitude
 * `targetLat` (see spinLatitude). `spunForSeconds` is how long this spin has lasted.
 */
export function spinCenter(
  center: LatLng,
  speedDegPerS: number,
  dt: number,
  targetLat: number,
  spunForSeconds: number,
): LatLng {
  const ramp = Math.min(1, spunForSeconds / LATITUDE_RAMP_SECONDS);
  const step = 1 - Math.exp((-dt * ramp) / LATITUDE_EASE_SECONDS);
  return {
    lat: center.lat + (targetLat - center.lat) * step,
    lng: wrapLng(center.lng - speedDegPerS * dt),
  };
}
