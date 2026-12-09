/*
 * viewSwitch.ts: the choreography of the 2D/3D toggle.
 *
 * The moment the toggle is pressed, the globe starts to unfold around the user's
 * own spot, with the cut (where the flat map's edges will meet) directly behind
 * them. Nothing turns or flies away first: the camera stays over the spot the user
 * was looking at, zooms out while the globe unfolds, and zooms back in as the flat
 * map settles (and the same way back), in one motion of MORPH_SECONDS.
 *
 * - The cut: the globe opens along a cut that runs through the frame's poles 180°
 *   from the frame's origin, and the poles stretch into the flat map's top and bottom
 *   edges (see toFrame in geo.ts). So the switch puts the user's spot at the frame's
 *   origin: the projection centre (originLat, centralMeridian) jumps to it. On the globe that
 *   can't be seen. The cut and the stretched poles then lie 90° or more from the
 *   user, behind the globe, so it opens from behind wherever they are, even near a
 *   pole. As the map flattens originLat eases back to 0, so the finished flat map is
 *   the usual one, north up. On the way back originLat grows back as it folds, and
 *   the map slides sideways, so it closes up behind the user too.
 * - The two ends (SwitchPath): where the camera is on the globe and where it lands
 *   on the flat map, fixed when the switch starts. The camera goes straight from one
 *   to the other, zooming out a little in between (at most MAX_SWITCH_ZOOM_OUT
 *   times its own zoom, so a close-in switch doesn't lose the user's spot). On the flat
 *   map it lands at the user's spot, but no further north or south than FLAT_MAX_LAT
 *   (beyond it the flat map is mostly stretched polar ice), and close enough for the flat
 *   map's limits. That slide towards the equator happens during the zoom-in, the one
 *   exception to the camera staying put. On the way back, the globe end is the exact
 *   reverse of how the user came if they left the flat map alone, their new spot at their
 *   old globe zoom if they only panned, and their new spot and zoom if they zoomed.
 * - The zoom-out never goes so far that the flat map's edges would leave empty space
 *   on screen. During the morph the pan limits themselves don't apply, so nothing
 *   pushes the camera off its path.
 *
 * The camera's spot follows from the morph progress (switchPathSpot), so switching
 * again mid-way just runs the morph back. With reduced motion it cuts straight to the
 * path's end, and flights land at once (CameraRig fades the map round the cut). When the
 * camera isn't on the path when a switch starts (toggled mid-flight to an expanded
 * location), it flies onto it first. With no morph to run, returnTo is a plain flight,
 * e.g. to an expanded location.
 */

import { MathUtils } from "three";

import type {
  CameraSpot,
  CameraState,
  Flight,
  Goal,
  MapUiState,
  SwitchPath,
} from "../../types/map";
import { easeInOutCubic } from "../easing";
import { GLOBE_RADIUS, relativeLng, wrapLng } from "../map/geo";
import { advanceMorphProgress, easedMorph, isMorphing, targetProgress } from "../map/morph";
import { clampSpot, GLOBE_MAX_LAT } from "./controls";
import {
  CAMERA_FOV,
  clampAltitude,
  flatMaxAltitude,
  GLOBE_ALTITUDE,
  visibleHalfHeight,
} from "./zoom";

/** The camera fields a view switch reads and writes each frame. */
type SwitchCameraKey =
  | "center"
  | "altitude"
  | "morphProgress"
  | "centralMeridian"
  | "originLat"
  | "switchPath"
  | "lastSwitchPath"
  | "returnTo";

/** What stepViewSwitch reads from the store each frame. */
export interface SwitchState extends Pick<CameraState, SwitchCameraKey>, Pick<MapUiState, "view"> {}

/** What stepViewSwitch returns for one frame. */
export interface SwitchStep extends Pick<CameraState, SwitchCameraKey> {
  /**
   * The camera is on the switch's path: the rig must not apply the pan limits, or it
   * would move off it.
   */
  followsPath: boolean;
  /** The flight to pass into the next frame. */
  flight: Flight | null;
}

const { DEG2RAD, clamp, lerp, smoothstep } = MathUtils;

/**
 * The flat map lands no further north or south than this: beyond it, it's mostly
 * stretched polar ice.
 */
export const FLAT_MAX_LAT = 60;

/**
 * How far a switch zooms out at most, as a factor on the camera's own altitude.
 * From the default zoom the flat map's limits stop it sooner, so this only tames a
 * switch from close in: without it, that one would swing out to the whole earth and
 * back, losing the spot the user was looking at on the way.
 */
export const MAX_SWITCH_ZOOM_OUT = 2;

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

/** Converts half the visible height, in degrees, to the altitude that shows it. */
const altitudeForHalfHeight = (degrees: number) =>
  (degrees * DEG2RAD * GLOBE_RADIUS) / visibleHalfHeight(1);

/**
 * The highest altitude at which the pan limits still allow `center` at this point of
 * the morph (see clampCenter in controls.ts, which this mirrors): any higher and the
 * flat map's edges would leave empty space on screen. Infinity on the globe itself.
 */
function maxAltitudeOver(
  center: CameraSpot["center"],
  morph: number,
  aspect: number,
  centralMeridian: number,
) {
  if (morph <= 0) return Infinity;
  // clampCenter's limits blend from the globe's (GLOBE_MAX_LAT, 180° lng) to the
  // flat map's (90° − half the visible height, 180° − half the visible width).
  // Solved for the visible half height in degrees:
  const latRoom = (lerp(GLOBE_MAX_LAT, 90, morph) - Math.abs(center.lat)) / morph;
  const lngRoom = (180 - Math.abs(relativeLng(center.lng, centralMeridian))) / (morph * aspect);
  return altitudeForHalfHeight(Math.max(0, Math.min(latRoom, lngRoom)));
}

/** True when two altitudes are the same zoom (the user didn't pinch in between). */
const sameZoom = (a: number, b: number) => Math.abs(Math.log(a / b)) < 1e-6;

/** Where a switch from the globe at `globe` lands on the flat map. */
function flatEnd(globe: CameraSpot, aspect: number): CameraSpot {
  const lat = clamp(globe.center.lat, -FLAT_MAX_LAT, FLAT_MAX_LAT);
  const altitude = Math.min(
    clampAltitude(globe.altitude, 1, aspect),
    // Close enough that the flat map's top or bottom edge stays off screen there.
    altitudeForHalfHeight(90 - Math.abs(lat)),
  );
  return { center: { lat, lng: globe.center.lng }, altitude };
}

/** Where a switch from the flat map at `flat` lands on the globe (see the header). */
function globeEnd(flat: CameraSpot, last: SwitchPath | null, aspect: number): CameraSpot {
  if (last && isAt(flat, last.flat)) return last.globe; // untouched: exactly back
  const altitude =
    last && sameZoom(flat.altitude, last.flat.altitude)
      ? last.globe.altitude // only panned: their globe zoom again
      : clampAltitude(flat.altitude, 0, aspect);
  return { center: { ...flat.center }, altitude };
}

/**
 * The two ends of a switch that starts now. `anchor` is returnTo: the spot the user
 * had when they pressed the toggle, or where a flight was heading.
 */
function planSwitch(s: SwitchState, anchor: CameraSpot, aspect: number): SwitchPath {
  // Leaving the flat map from where the user is.
  if (s.morphProgress >= 1 && isAt(s, anchor)) {
    return { flat: anchor, globe: globeEnd(anchor, s.lastSwitchPath, aspect) };
  }
  // Leaving the globe, or a flight's goal away from the camera: the anchor is the globe end.
  return { globe: anchor, flat: flatEnd(anchor, aspect) };
}

/**
 * Where the camera is during a switch, at a point of the morph (`progress` is the
 * linear morph progress, 0 = globe, 1 = flat): at the path's globe end at 0 and its
 * flat end at 1, zoomed out in between towards the whole earth, but at most
 * MAX_SWITCH_ZOOM_OUT times its own zoom and only as far as the flat map's limits
 * allow. The centre only moves in the flat
 * half, so a slide towards the equator happens while zooming in on the flat map.
 */
export function switchPathSpot(
  path: SwitchPath,
  progress: number,
  aspect: number,
  centralMeridian: number,
): CameraSpot {
  const { globe, flat } = path;
  const morph = easedMorph({ morphProgress: progress });
  const slide = smoothstep(progress, 0.5, 1);
  const center = {
    lat: lerp(globe.center.lat, flat.center.lat, slide),
    lng: wrapLng(globe.center.lng + wrapLng(flat.center.lng - globe.center.lng) * slide),
  };
  // The two ends blended on a log scale, so the zoom changes evenly.
  const own = lerp(Math.log(globe.altitude), Math.log(flat.altitude), morph);
  const peak = Math.max(
    own,
    Math.min(
      Math.log(overviewAltitude(morph, aspect)),
      Math.log(maxAltitudeOver(center, morph, aspect, centralMeridian)),
      own + Math.log(MAX_SWITCH_ZOOM_OUT),
    ),
  );
  // How far out: 0 at either end, 1 halfway, starting and stopping gently.
  const out = Math.sin(Math.PI * progress) ** 2;
  let altitude = lerp(own, peak, out); // log scale
  // Once the map is (nearly) flat, keep its edges off screen. Phased in as it
  // flattens: on a still-round globe there are no edges to show, and capping there
  // would make a polar spot jump the moment the switch starts.
  const capWeight = smoothstep(morph, 0.5, 0.9);
  const cap = Math.log(maxAltitudeOver(center, morph, aspect, centralMeridian));
  altitude -= capWeight * Math.max(0, altitude - cap);
  return { center, altitude: clampAltitude(Math.exp(altitude), morph, aspect) };
}

/**
 * The latitude of origin at a point of the morph: the globe end's latitude on the
 * globe, so the camera is on the frame's equator, easing to 0 on the flat map, so it
 * ends up as the usual north-up map. The same curve both ways.
 */
function originLatAt(globeLat: number, progress: number) {
  return globeLat * (1 - easedMorph({ morphProgress: progress }));
}

/**
 * The central meridian for the next frame of the morph. Leaving the globe, it jumps
 * to the globe end's longitude (unseen on the globe), so the cut is behind the user.
 * Folding back up, it slides towards it in step with the morph, arriving just as the
 * globe closes, so the user ends up at its front. Otherwise it stays put.
 */
function nextCentralMeridian(s: SwitchState, globeLng: number, nextProgress: number) {
  if (s.morphProgress === 0) return wrapLng(globeLng);
  if (nextProgress < s.morphProgress) {
    const offset = relativeLng(s.centralMeridian, globeLng) * (nextProgress / s.morphProgress);
    return wrapLng(globeLng + offset);
  }
  return s.centralMeridian;
}

const MIN_FLIGHT_SECONDS = 0.5;
const MAX_FLIGHT_SECONDS = 0.9;

/**
 * Seconds for a flight between two spots: longer for a longer trip or a bigger
 * zoom change, so short hops don't crawl and long ones don't whip past.
 */
export function flightDuration(from: CameraSpot, to: CameraSpot) {
  const degrees = Math.hypot(
    to.center.lat - from.center.lat,
    wrapLng(to.center.lng - from.center.lng),
  );
  const zoomSteps = Math.abs(Math.log2(to.altitude / from.altitude));
  if (degrees < 1e-6 && zoomSteps < 1e-6) return 0;
  const size = clamp(Math.max(degrees / 180, zoomSteps / 3), 0, 1);
  return lerp(MIN_FLIGHT_SECONDS, MAX_FLIGHT_SECONDS, size);
}

/**
 * The camera spot `t` (0–1) of the way through a flight. Centre and altitude share
 * one eased curve. Altitude moves on a log scale, so each halving of the
 * distance takes equally long and the final zoom-in doesn't speed up.
 *
 * Lat/lng are interpolated directly, and the result's longitude is wrapped. Which way
 * round the flight goes is decided by `to`: flightTarget unwraps its longitude
 * (it may lie past ±180) so a straight interpolation takes the right way.
 */
export function flightSpot(from: CameraSpot, to: CameraSpot, t: number): CameraSpot {
  const eased = t >= 1 ? 1 : easeInOutCubic(Math.max(t, 0));
  return {
    center: {
      lat: lerp(from.center.lat, to.center.lat, eased),
      lng: wrapLng(lerp(from.center.lng, to.center.lng, eased)),
    },
    altitude: eased === 1 ? to.altitude : from.altitude * (to.altitude / from.altitude) ** eased,
  };
}

/**
 * `to` with its longitude unwrapped for flightSpot, so the flight goes the right way
 * round. On the globe that's the shortest way. On the flat map it's the way that
 * stays on the map: a flight never crosses the map's edges, which lie 180° either
 * side of `centralMeridian`, even when going round the other way would be shorter.
 */
export function flightTarget(
  from: CameraSpot,
  to: CameraSpot,
  morph: number,
  centralMeridian: number,
): CameraSpot {
  const delta =
    morph < 0.5
      ? wrapLng(to.center.lng - from.center.lng)
      : relativeLng(to.center.lng, centralMeridian) - relativeLng(from.center.lng, centralMeridian);
  return { center: { lat: to.center.lat, lng: from.center.lng + delta }, altitude: to.altitude };
}

/**
 * True while a view switch is running: the morph hasn't arrived, or the camera hasn't
 * flown back yet.
 */
export function isSwitching(s: Pick<SwitchState, "view" | "morphProgress" | "returnTo">) {
  return s.returnTo !== null || isMorphing(s);
}

const EPSILON = 1e-6;

function isAt(spot: CameraSpot, target: CameraSpot) {
  return (
    Math.abs(spot.center.lat - target.center.lat) < EPSILON &&
    Math.abs(wrapLng(spot.center.lng - target.center.lng)) < EPSILON &&
    Math.abs(spot.altitude - target.altitude) < EPSILON * target.altitude
  );
}

/**
 * Advances a running view switch (or a returnTo flight) by one frame. Returns null
 * when nothing is running, so the caller handles the camera as usual (flick glide etc.).
 * `flight` is the value this returned last frame, kept by the caller. On the `endless`
 * flat map (endlessMap.ts) a plain flight isn't held back by the left and right edges.
 */
export function stepViewSwitch(
  s: SwitchState,
  flight: Flight | null,
  dt: number,
  aspect: number,
  reducedMotion = false,
  endless = false,
): SwitchStep | null {
  if (!isSwitching(s)) return null;

  const morphing = isMorphing(s);
  // The spot the user had when they pressed the toggle (or where a flight was heading).
  const anchor = s.returnTo ?? { center: s.center, altitude: s.altitude };
  const path = morphing ? (s.switchPath ?? planSwitch(s, anchor, aspect)) : null;
  let target: CameraSpot = anchor;

  if (path) {
    const onPath = switchPathSpot(path, s.morphProgress, aspect, s.centralMeridian);
    // The usual case: run the morph, with the camera following its path. With reduced
    // motion it's over in this one step, wherever the camera is.
    if (reducedMotion || isAt(s, onPath)) {
      const morphProgress = reducedMotion
        ? targetProgress(s.view)
        : advanceMorphProgress(s.morphProgress, s.view, dt);
      const arrived = morphProgress === targetProgress(s.view);
      const centralMeridian = nextCentralMeridian(s, path.globe.center.lng, morphProgress);
      return {
        ...switchPathSpot(path, morphProgress, aspect, centralMeridian),
        morphProgress,
        centralMeridian,
        // Back to plain once it's over: with the camera right over its spot, unseen.
        originLat: arrived ? 0 : originLatAt(path.globe.center.lat, morphProgress),
        followsPath: true,
        switchPath: arrived ? null : path,
        // Remembered, so a switch straight back can retrace it (see globeEnd).
        lastSwitchPath: arrived ? path : s.lastSwitchPath,
        returnTo: arrived ? null : s.returnTo,
        flight: null,
      };
    }
    // Not on the path yet: fly onto it first, with the morph waiting.
    target = onPath;
  }

  // Not morphing, isSwitching held because returnTo is set, so anchor is returnTo itself.
  const goal: Goal = morphing ? "path" : anchor;
  const morph = easedMorph(s);

  // A new goal (e.g. the toggle pressed during a flight) starts a fresh flight from where
  // the camera is now.
  if (!flight || flight.goal !== goal) {
    const from = { center: s.center, altitude: s.altitude };
    // Where the map is centred when it lands: there itself, on the endless map.
    const landingMeridian = endless && !morphing ? target.center.lng : s.centralMeridian;
    const to = flightTarget(
      from,
      clampSpot(target, morph, aspect, landingMeridian),
      morph,
      s.centralMeridian,
    );
    flight = { goal, from, to, elapsed: 0, duration: flightDuration(from, to) };
  }

  const elapsed = Math.min(flight.elapsed + dt, flight.duration);
  const done = reducedMotion || elapsed >= flight.duration;
  const spot = flightSpot(flight.from, flight.to, done ? 1 : elapsed / flight.duration);
  return {
    ...spot,
    morphProgress: s.morphProgress,
    centralMeridian: s.centralMeridian,
    originLat: s.originLat,
    followsPath: false,
    // Kept while flying onto it, so the path stays the same once the morph runs.
    switchPath: path,
    lastSwitchPath: s.lastSwitchPath,
    // A flight onto the path keeps returnTo: the morph still needs it.
    returnTo: done && !morphing ? null : s.returnTo,
    flight: done ? null : { ...flight, elapsed },
  };
}
