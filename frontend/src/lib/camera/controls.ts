/*
 * controls.ts: the math behind the touch gestures.
 *
 * The map is driven entirely by touch: drag to rotate or pan, flick to glide,
 * tap a pin. @use-gesture/react reads the raw pointers (drag deltas, pinch
 * spread, release velocity, taps vs drags). Off-the-shelf camera controls can't
 * pan the flat map or keep the ground under the finger, so this file turns those
 * gestures into map movement: zoom-aware drag speed, pan limits, and the flick's
 * glide and decay.
 *
 * The view is a centre point (lat/lng) plus an altitude (see zoom.ts). Dragging
 * moves the centre on both the globe and the flat map, so the two views share
 * one state and the morph only changes how that state is drawn.
 */

import { MathUtils } from "three";

import type { LatLng } from "../../types/geo";
import type { CameraSpot, Vec2 } from "../../types/map";
import { relativeLng, unitsToDegrees, wrapLng } from "../map/geo";
import { clampAltitude, unitsPerPixel, visibleHalfHeight } from "./zoom";

const { DEG2RAD, clamp, lerp } = MathUtils;

/**
 * The globe camera's furthest reach towards a pole. Past this, keeping north up starts to
 * break down.
 */
export const GLOBE_MAX_LAT = 70;
const MIN_LAT_STRETCH = Math.cos(GLOBE_MAX_LAT * DEG2RAD);

/** Degrees of arc per screen pixel at the centre of the screen. */
export function degreesPerPixel(altitude: number, viewportHeight: number) {
  return unitsToDegrees(unitsPerPixel(altitude, viewportHeight));
}

/**
 * Moves the centre so the ground follows the finger. The step scales with
 * altitude, so zoomed in, a swipe rotates the globe less.
 * dx/dy are pointer deltas in CSS pixels (screen y points down).
 */
export function panCenter(
  center: LatLng,
  dxPx: number,
  dyPx: number,
  altitude: number,
  morph: number,
  viewportHeight: number,
): LatLng {
  const step = degreesPerPixel(altitude, viewportHeight);
  // On the globe, a degree of longitude shrinks towards the poles. On the flat map it doesn't.
  const lngStretch = lerp(Math.max(Math.cos(center.lat * DEG2RAD), MIN_LAT_STRETCH), 1, morph);
  return {
    lat: center.lat + dyPx * step,
    lng: center.lng - (dxPx * step) / lngStretch,
  };
}

/**
 * Globe: wraps longitude and keeps clear of the poles.
 * Flat map: keeps the map's edges outside the screen, or, where the map is smaller
 * than the screen in a direction (zoomed out), keeps it centred that way. It's centred on
 * `centralMeridian` (see relativeLng), so its left and right edges lie 180° either side.
 * The limits blend with the morph, so the centre eases in during the transition instead of jumping.
 */
export function clampCenter(
  center: LatLng,
  altitude: number,
  morph: number,
  aspect: number,
  centralMeridian = 0,
): LatLng {
  const halfHeightDeg = unitsToDegrees(visibleHalfHeight(altitude));
  const latLimit = lerp(GLOBE_MAX_LAT, Math.max(0, 90 - halfHeightDeg), morph);
  const lngLimit = lerp(180, Math.max(0, 180 - halfHeightDeg * aspect), morph);
  const lng = clamp(relativeLng(center.lng, centralMeridian), -lngLimit, lngLimit);
  return {
    lat: clamp(center.lat, -latLimit, latLimit),
    lng: wrapLng(lng + centralMeridian),
  };
}

/**
 * A spot moved inside the zoom and pan limits of the given morph. The one place
 * both limits are applied together, for normal movement and the view switch alike.
 */
export function clampSpot(
  spot: CameraSpot,
  morph: number,
  aspect: number,
  centralMeridian = 0,
): CameraSpot {
  const altitude = clampAltitude(spot.altitude, morph, aspect);
  return { center: clampCenter(spot.center, altitude, morph, aspect, centralMeridian), altitude };
}

/**
 * No movement: the flick velocity when nothing is gliding. Shared, so comparing by
 * reference works.
 */
export const STILL: Readonly<Vec2> = Object.freeze({ x: 0, y: 0 });

/**
 * Longest step one frame of camera movement may take (CameraRig, ZoomButtons), so the
 * first frame after a stall (e.g. a hidden tab) doesn't jump.
 */
export const MAX_FRAME_SECONDS = 0.1;

const MAX_FLICK_PX_PER_SECOND = 5000;

/**
 * The flick velocity at release, from a use-gesture drag's `velocity` (unsigned,
 * px/ms) and `direction` (sign per axis). Returns signed px/s, capped so a wild
 * flick can't spin the globe round several times. use-gesture already gives zero
 * when the finger stopped before lifting, so a drag that ends still doesn't glide.
 */
export function releaseVelocity(
  velocity: readonly [number, number],
  direction: readonly [number, number],
): Vec2 {
  const v = { x: velocity[0] * direction[0] * 1000, y: velocity[1] * direction[1] * 1000 };
  const speed = Math.hypot(v.x, v.y);
  if (speed <= MAX_FLICK_PX_PER_SECOND) return v;
  const k = MAX_FLICK_PX_PER_SECOND / speed;
  return { x: v.x * k, y: v.y * k };
}

/** How quickly a flick slows down: the velocity drops to ~37% every this many seconds. */
export const FLICK_TIME_CONSTANT_SECONDS = 0.325;
const MIN_FLICK_SPEED = 20; // px/s

/**
 * Advances a flick by one frame with exponential decay. The returned dx/dy is the
 * exact distance covered during dt, so the glide is the same at any frame rate.
 * Feed dx/dy to panCenter like a drag.
 */
export function stepFlick(velocity: Vec2, dt: number) {
  const decay = Math.exp(-dt / FLICK_TIME_CONSTANT_SECONDS);
  const travelled = FLICK_TIME_CONSTANT_SECONDS * (1 - decay);
  const next = { x: velocity.x * decay, y: velocity.y * decay };
  return {
    dx: velocity.x * travelled,
    dy: velocity.y * travelled,
    velocity: next,
    stopped: Math.hypot(next.x, next.y) < MIN_FLICK_SPEED,
  };
}

/**
 * How far a finger may move, in CSS pixels, and still count as a tap.
 * Used for use-gesture's tapsThreshold (so a tap doesn't nudge the map) and
 * against R3F's event.delta on pins (so the end of a drag doesn't open a pin).
 */
export const TAP_SLOP_PX = 10;

/**
 * The name of a marker's invisible hit area (scene/MapMarker.tsx), so the tap targets
 * debug overlay (scene/debug/TapTargets.tsx) can find them in the scene.
 */
export const TAP_TARGET_NAME = "tapTarget";
