/*
 * viewSwitch.ts: the choreography of the 2D/3D toggle.
 *
 * The globe always unfolds around the same point, lat 0 / lng 0, so the seam
 * (lng ±180) stays behind it and the user sees the whole earth open up from the
 * front. A switch therefore runs in three steps:
 *
 * 1. Out: fly to that point while zooming out until the whole earth is in frame.
 * 2. Unfold: run the morph, with the camera pulling back as the map widens.
 * 3. In: fly back to the centre and zoom the user had before the switch.
 *
 * The store only keeps the chosen view, the morph progress and `returnTo` (where
 * to come back to). The current step is worked out from those every frame, so
 * switching again mid-way simply turns round from wherever the camera is and
 * still ends where the user started.
 */

import { MathUtils } from "three";

import type { LatLng } from "../types/geo";
import type { CameraSpot, Flight, Goal, SwitchState, SwitchStep } from "../types/map";
import { clampSpot } from "./controls";
import { GLOBE_RADIUS } from "./geo";
import { advanceMorphProgress, easedMorph, easeInOutCubic, targetProgress } from "./morph";
import { CAMERA_FOV, flatMaxAltitude, GLOBE_ALTITUDE } from "./zoom";

const { DEG2RAD, clamp, lerp } = MathUtils;

/** The point the globe unfolds around: the middle of the flat map, with the seam right behind it. */
export const FRONT: LatLng = { lat: 0, lng: 0 };

/** Room left around the globe in the overview, as a factor on the camera's distance. */
const OVERVIEW_MARGIN = 1.1;

/** Altitude at which the whole globe fits the screen, in both directions, with a little margin. */
export function globeOverviewAltitude(aspect: number) {
  const halfV = (CAMERA_FOV / 2) * DEG2RAD;
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  const distance = 1 / Math.sin(Math.min(halfV, halfH)); // from the globe's centre, in radii
  return Math.min((distance * OVERVIEW_MARGIN - 1) * GLOBE_RADIUS, GLOBE_ALTITUDE.max);
}

/**
 * The "whole earth" altitude at any point of the morph: the globe fitting the
 * screen at 0, the flat map's widest view at 1, blended in between so the camera
 * pulls back as the map widens.
 */
export function overviewAltitude(morph: number, aspect: number) {
  return lerp(globeOverviewAltitude(aspect), flatMaxAltitude(aspect), morph);
}

const MIN_FLIGHT_DURATION = 0.5; // s
const MAX_FLIGHT_DURATION = 0.9; // s

/**
 * Seconds for a flight between two spots: longer for a longer trip or a bigger
 * zoom change, so short hops don't crawl and long ones don't whip past.
 */
export function flightDuration(from: CameraSpot, to: CameraSpot) {
  const degrees = Math.hypot(to.center.lat - from.center.lat, to.center.lng - from.center.lng);
  const zoomSteps = Math.abs(Math.log2(to.altitude / from.altitude));
  if (degrees < 1e-6 && zoomSteps < 1e-6) return 0;
  const size = clamp(Math.max(degrees / 180, zoomSteps / 3), 0, 1);
  return lerp(MIN_FLIGHT_DURATION, MAX_FLIGHT_DURATION, size);
}

/**
 * The camera spot `t` (0–1) of the way through a flight. Centre and altitude share
 * one eased curve. Altitude moves on a log scale, so each halving of the
 * distance takes equally long and the final zoom-in doesn't speed up.
 *
 * Interpolating lat/lng directly is the shortest path here: one end is always
 * FRONT (lng 0) and longitudes stay within ±180, so it never crosses the seam.
 */
export function flightSpot(from: CameraSpot, to: CameraSpot, t: number): CameraSpot {
  if (t >= 1) return { center: { ...to.center }, altitude: to.altitude };
  const eased = easeInOutCubic(Math.max(t, 0));
  return {
    center: {
      lat: lerp(from.center.lat, to.center.lat, eased),
      lng: lerp(from.center.lng, to.center.lng, eased),
    },
    altitude: from.altitude * (to.altitude / from.altitude) ** eased,
  };
}

/** True while a view switch is running: the morph hasn't arrived, or the camera hasn't flown back yet. */
export function isSwitching(s: Pick<SwitchState, "view" | "morphProgress" | "returnTo">) {
  return s.returnTo !== null || s.morphProgress !== targetProgress(s.view);
}

const EPSILON = 1e-6;

function isAtOverview(spot: CameraSpot, morph: number, aspect: number) {
  const overview = overviewAltitude(morph, aspect);
  return (
    Math.abs(spot.center.lat - FRONT.lat) < EPSILON &&
    Math.abs(spot.center.lng - FRONT.lng) < EPSILON &&
    Math.abs(spot.altitude - overview) < EPSILON * overview
  );
}

/**
 * Advances a running view switch by one frame. Returns null when no switch is
 * running, so the caller handles the camera as usual (flick glide etc.).
 * `flight` is the value this returned last frame, kept by the caller.
 */
export function stepViewSwitch(
  s: SwitchState,
  flight: Flight | null,
  dt: number,
  aspect: number,
): SwitchStep | null {
  if (!isSwitching(s)) return null;

  const morph = easedMorph(s);
  const morphing = s.morphProgress !== targetProgress(s.view);

  // 2. Unfold: the camera is in place, so the morph runs and the camera keeps the whole earth framed.
  if (morphing && isAtOverview(s, morph, aspect)) {
    const morphProgress = advanceMorphProgress(s.morphProgress, s.view, dt);
    return {
      center: { ...FRONT },
      altitude: overviewAltitude(easedMorph({ morphProgress }), aspect),
      morphProgress,
      returnTo: s.returnTo,
      flight: null,
    };
  }

  // 1. Out (before the morph) or 3. In (after it). returnTo is set whenever the morph has arrived here.
  const goal: Goal = morphing ? "overview" : (s.returnTo as CameraSpot);

  // A new goal (e.g. the toggle pressed again) starts a fresh flight from where the camera is now.
  if (!flight || flight.goal !== goal) {
    const from = { center: s.center, altitude: s.altitude };
    const to =
      goal === "overview"
        ? { center: { ...FRONT }, altitude: overviewAltitude(morph, aspect) }
        : clampSpot(goal, morph, aspect);
    flight = { goal, from, to, elapsed: 0, duration: flightDuration(from, to) };
  }

  const elapsed = Math.min(flight.elapsed + dt, flight.duration);
  const done = elapsed >= flight.duration;
  const spot = flightSpot(flight.from, flight.to, done ? 1 : elapsed / flight.duration);
  return {
    ...spot,
    morphProgress: s.morphProgress,
    returnTo: done && goal === s.returnTo ? null : s.returnTo,
    flight: done ? null : { ...flight, elapsed },
  };
}
