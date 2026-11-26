/*
 * morph.ts: the animated globe ↔ flat map transition.
 *
 * The 2D/3D toggle must unfold the globe into the flat map (and back) smoothly,
 * with no jump. The globe shader bends the geometry using one `morph` value
 * (0 = globe, 1 = flat). This file drives that value over time, eases it, and
 * moves the camera with the unfolding surface, so the spot the user was looking
 * at stays in front of them for the whole transition.
 */

import { Vector3, type Camera } from "three";

import type { LatLng } from "../types/geo";
import type { MapView } from "../types/map";
import { latLngToPosition, surfaceNormal } from "./geo";

/** Seconds for a full globe ↔ flat transition, zooming out and back in included (see viewSwitch.ts). */
export const MORPH_DURATION = 2;

/** The progress a view settles at: 0 = globe, 1 = flat. */
export function targetProgress(view: MapView) {
  return view === "flat" ? 1 : 0;
}

/**
 * Moves the linear transition progress (0 = globe, 1 = flat) towards the chosen view.
 * Toggling mid-transition just reverses direction from where it is.
 */
export function advanceMorphProgress(
  progress: number,
  view: MapView,
  dt: number,
  duration = MORPH_DURATION,
) {
  const target = targetProgress(view);
  const step = dt / duration;
  return progress < target ? Math.min(progress + step, target) : Math.max(progress - step, target);
}

/**
 * Turns linear progress into the morph value. Use the eased value everywhere:
 * the shader's uMorph, latLngToPosition for pins and placeCamera.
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

/**
 * The morph value for drawing (shader, pins, camera): the eased transition progress.
 * Takes the map store's state directly, e.g. easedMorph(useMapStore.getState()).
 */
export function easedMorph(state: { morphProgress: number }) {
  return easeInOutSine(state.morphProgress);
}

/** True while the globe is (un)folding: the morph hasn't reached the chosen view yet. */
export function isMorphing(s: { view: MapView; morphProgress: number }) {
  return s.morphProgress !== targetProgress(s.view);
}

const _target = new Vector3();
const _normal = new Vector3();

/**
 * Puts the camera `altitude` above the centre point, looking straight down at it.
 * During the morph it follows that point as the surface unfolds. On the globe that
 * means orbiting the origin, on the flat map hovering over the plane.
 */
export function placeCamera(camera: Camera, center: LatLng, altitude: number, morph: number) {
  latLngToPosition(center.lat, center.lng, morph, _target);
  surfaceNormal(center.lat, center.lng, morph, _normal);
  camera.position.copy(_target).addScaledVector(_normal, altitude);
  camera.up.set(0, 1, 0);
  camera.lookAt(_target);
}
