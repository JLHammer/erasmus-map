/*
 * zoom.ts: how close the camera is, and what that means.
 *
 * The map is pinch-zoomable within limits in both views, and clustering needs to
 * know how zoomed in the user is. Zoom is expressed as altitude: the camera's
 * distance to the surface point at the centre of the screen, in world units. That
 * one number means the same thing on the globe and on the flat map. This file holds
 * the zoom limits for each view, turns pinches, zoom-button presses and mouse-wheel
 * input into new altitudes, and translates altitude into the web-map zoom levels that
 * supercluster expects.
 */

import { MathUtils } from "three";

import type { ZoomDirection } from "../../types/zoom";
import { GLOBE_CIRCUMFERENCE, GLOBE_RADIUS } from "../map/geo";

/** Vertical field of view in degrees. The scene's camera must use this value. */
export const CAMERA_FOV = 45;
const TAN_HALF_FOV = Math.tan((CAMERA_FOV * MathUtils.DEG2RAD) / 2);

export const GLOBE_ALTITUDE = {
  min: 0.3 * GLOBE_RADIUS,
  max: 4 * GLOBE_RADIUS,
  default: 2 * GLOBE_RADIUS,
};

/**
 * Closest zoom on the flat map. Its furthest comes from flatMaxAltitude, which depends on
 * the screen's aspect.
 */
export const FLAT_MIN_ALTITUDE = 0.15 * GLOBE_RADIUS;

/**
 * Supercluster's default `extent`. Measuring the world in these units makes
 * supercluster's `radius` option mean real screen pixels.
 */
export const TILE_SIZE = 512;

/** Half the height of the visible ground at the screen centre, in world units. */
export function visibleHalfHeight(altitude: number) {
  return altitude * TAN_HALF_FOV;
}

/**
 * World units covered by one CSS pixel at the screen centre.
 * Pixels → units: px * unitsPerPixel(...). Units → pixels: units / unitsPerPixel(...).
 */
export function unitsPerPixel(altitude: number, viewportHeight: number) {
  return (2 * visibleHalfHeight(altitude)) / viewportHeight;
}

/**
 * The flat map's furthest zoom: the map's full width just fits the screen, so a
 * passer-by sees every country from east to west without touching it. The map is
 * 2:1, so on a screen narrower than that (a 16:9 screen) an empty band shows above
 * and below it; zooming in a little covers the screen again. On a wider screen the
 * map is taller than the screen and the polar regions are trimmed instead (a drag
 * brings them in): they're only ice, where there are no partners.
 */
export function flatMaxAltitude(aspect: number) {
  return (Math.PI * GLOBE_RADIUS) / (TAN_HALF_FOV * aspect);
}

/** Zoom limits blended between the two views, so they stay continuous during the morph. */
export function altitudeLimits(morph: number, aspect: number) {
  return {
    min: MathUtils.lerp(GLOBE_ALTITUDE.min, FLAT_MIN_ALTITUDE, morph),
    max: MathUtils.lerp(GLOBE_ALTITUDE.max, flatMaxAltitude(aspect), morph),
  };
}

export function clampAltitude(altitude: number, morph: number, aspect: number) {
  const { min, max } = altitudeLimits(morph, aspect);
  return MathUtils.clamp(altitude, min, max);
}

/**
 * Altitude during a pinch. Spreading the fingers to twice the distance halves
 * the altitude, so the ground scales with the fingers.
 */
export function pinchAltitude(startAltitude: number, startSpread: number, spread: number) {
  if (startSpread <= 0 || spread <= 0) return startAltitude;
  return startAltitude * (startSpread / spread);
}

/**
 * How much one tap of a zoom button (ui/ZoomButtons.tsx) zooms: twice as close, or twice
 * as far.
 */
export const ZOOM_STEP = 2;

/** The altitude one zoom-button press heads for, from `altitude`, inside the limits. */
export function steppedAltitude(
  altitude: number,
  direction: ZoomDirection,
  morph: number,
  aspect: number,
) {
  const next = direction === "in" ? altitude / ZOOM_STEP : altitude * ZOOM_STEP;
  return clampAltitude(next, morph, aspect);
}

/**
 * Leeway for "at the limit", so rounding in the camera rig doesn't leave a button half a
 * hair from it.
 */
const LIMIT_TOLERANCE = 1e-3;

/** The camera is at the limit a zoom button heads for, so that button has nothing left to do. */
export function atZoomLimit(
  altitude: number,
  direction: ZoomDirection,
  morph: number,
  aspect: number,
) {
  const { min, max } = altitudeLimits(morph, aspect);
  return direction === "in"
    ? altitude <= min * (1 + LIMIT_TOLERANCE)
    : altitude >= max * (1 - LIMIT_TOLERANCE);
}

/**
 * The default zoom, which the reset button (ui/ZoomButtons.tsx) and the idle reset go
 * back to: the globe's default altitude, on the flat map too, within the view's
 * limits. (A switch to the flat map can open it a little closer, so the map fills the
 * screen around a northern spot: lib/camera/viewSwitch.ts.)
 */
export function defaultAltitude(morph: number, aspect: number) {
  return clampAltitude(GLOBE_ALTITUDE.default, morph, aspect);
}

/** The camera is at the default zoom, so the reset button has nothing to do. */
export function atDefaultZoom(altitude: number, morph: number, aspect: number) {
  const target = defaultAltitude(morph, aspect);
  return Math.abs(altitude - target) <= target * LIMIT_TOLERANCE;
}

const WHEEL_SPEED = 0.001;

/** Mouse-wheel zoom, for development on a desktop. */
export function wheelAltitude(altitude: number, deltaY: number) {
  return altitude * Math.exp(deltaY * WHEEL_SPEED);
}

const TRACKPAD_PINCH_SPEED = 0.01;
/** Far above a pinch's usual steps, but caps the big one from ctrl + a mouse-wheel notch. */
const MAX_TRACKPAD_PINCH_STEP = 25;

/** Trackpad-pinch zoom, for development on a laptop. The steps are far smaller than a wheel's. */
export function trackpadPinchAltitude(altitude: number, deltaY: number) {
  const step = MathUtils.clamp(deltaY, -MAX_TRACKPAD_PINCH_STEP, MAX_TRACKPAD_PINCH_STEP);
  return altitude * Math.exp(step * TRACKPAD_PINCH_SPEED);
}

/**
 * Converts altitude to a web-map zoom level (0 = whole world, ~16 = street level) for supercluster.
 * Uses the viewport height in CSS pixels. Returns a fraction, which supercluster floors.
 */
export function zoomFromAltitude(altitude: number, viewportHeight: number) {
  const worldWidthPx = GLOBE_CIRCUMFERENCE / unitsPerPixel(altitude, viewportHeight);
  return Math.log2(worldWidthPx / TILE_SIZE);
}

/**
 * Inverse of zoomFromAltitude, e.g. to fly to supercluster's getClusterExpansionZoom.
 * Works out the units per pixel the zoom level asks for, then solves unitsPerPixel for altitude.
 */
export function altitudeFromZoom(zoom: number, viewportHeight: number) {
  const worldWidthPx = TILE_SIZE * 2 ** zoom;
  const unitsPerPx = GLOBE_CIRCUMFERENCE / worldWidthPx;
  return (unitsPerPx * viewportHeight) / (2 * TAN_HALF_FOV);
}
