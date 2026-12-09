/*
 * geo.ts: lat/lng ↔ the 3D scene.
 *
 * Every activity has a real-world location (lat/lng from Sanity), but the scene
 * works in x/y/z. This file is the one place that conversion lives: where a point
 * sits on the globe, on the flat map or anywhere between the two during the morph,
 * which way the surface faces there, how to stand an object (like a pin) on it,
 * and whether the camera can currently see it.
 * It also validates coordinates, so a missing or broken geopoint in the CMS is
 * skipped instead of crashing the map or drawing a pin in the wrong place.
 *
 * The position and normal formulas are mirrored in GLSL (scene/shaders/geo.ts), which
 * the globe and the coastline and border lines use. Change one and you must change the other.
 */

import { MathUtils, Vector3, type Camera, type Object3D } from "three";

import type { GeoBuffer, LatLng } from "../../types/geo";
import type { ProjectionFrame } from "../../types/map";
import type { ScreenPoint, ScreenSize } from "../../types/screen";

/**
 * Globe radius in world units. Altitudes and pan limits elsewhere in lib/ are measured in
 * the same units.
 */
export const GLOBE_RADIUS = 1;

/** The Earth's mean radius in km: what one GLOBE_RADIUS stands for on the ground. */
export const EARTH_RADIUS_KM = 6371;

/** The tilt of the Earth's axis, in degrees: where the tropics and polar circles lie. */
export const AXIAL_TILT_DEG = 23.44;

/** Distance once around the globe at the equator, which is also the flat map's width. */
export const GLOBE_CIRCUMFERENCE = 2 * Math.PI * GLOBE_RADIUS;

/** Techcollege, Aalborg. The default view centres here. */
export const HOME: LatLng = { lat: 57.05, lng: 9.92 };

const { DEG2RAD, RAD2DEG, clamp, lerp } = MathUtils;

/** Wraps a longitude into [-180, 180). One already in range comes back exactly as it was. */
export function wrapLng(lng: number) {
  if (lng >= -180 && lng < 180) return lng; // the arithmetic below would add rounding noise
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/**
 * A longitude measured from the central meridian: the longitude part of the scene's
 * frame. Scene code should use toFrame, which adds the latitude of origin. On its own
 * it serves the finished flat map's layout, whose latitude of origin is 0 (pan limits,
 * flights, clusters).
 */
export function relativeLng(lng: number, centralMeridian: number) {
  return wrapLng(lng - centralMeridian);
}

/** The projection centre at lat 0 / lng 0: the frame where positions are plain lat/lng. */
export const PLAIN_FRAME: ProjectionFrame = Object.freeze({ centralMeridian: 0, originLat: 0 });

const _frameDir = new Vector3();

/**
 * A lat/lng in the scene's frame: what everything that turns lat/lng into a scene
 * position works in (latLngToPosition and the functions built on it, the camera,
 * the shaders' geoToFrame).
 *
 * The globe is cut open along the frame's antimeridian, 180° from the frame's origin,
 * and its two poles stretch into the flat map's top and bottom edges. During a view
 * switch the frame is turned so the user's spot is at its origin (see viewSwitch.ts):
 * the longitude is measured from `centralMeridian`, then the globe is turned about its
 * east–west axis by `originLat` degrees, which moves that latitude to the frame's
 * equator. (originLat, centralMeridian) is the projection centre, the point the globe
 * unfolds around. Then the cut and both stretched poles lie 90° or more from the
 * user, behind the globe, wherever they are. As the map flattens originLat goes back to 0,
 * so the finished flat map is the usual one, north up.
 *
 * On the globe the frame can't be seen, because the world and the camera turn
 * together. Stored positions (camera centre, locations) stay plain.
 */
export function toFrame(lat: number, lng: number, frame: ProjectionFrame): LatLng {
  const rel = relativeLng(lng, frame.centralMeridian);
  if (frame.originLat === 0) return { lat, lng: rel };
  latLngToDirection(lat, rel, _frameDir);
  const turn = frame.originLat * DEG2RAD;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const { x, y, z } = _frameDir;
  return directionToLatLng(_frameDir.set(x, y * c - z * s, y * s + z * c));
}

/** The inverse of toFrame: a lat/lng in `frame` back to a plain lat/lng. */
export function fromFrame(lat: number, lng: number, frame: ProjectionFrame): LatLng {
  let plain: LatLng = { lat, lng };
  if (frame.originLat !== 0) {
    latLngToDirection(lat, lng, _frameDir);
    const turn = frame.originLat * DEG2RAD;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const { x, y, z } = _frameDir;
    plain = directionToLatLng(_frameDir.set(x, y * c + z * s, -y * s + z * c));
  }
  return { lat: plain.lat, lng: wrapLng(plain.lng + frame.centralMeridian) };
}

/**
 * Returns a clean LatLng, or null when the point can't be placed on the map:
 * missing, non-finite or out-of-range values, and 0,0 ("Null Island"), which is
 * what an unset coordinate usually turns into.
 */
export function parseLatLng(
  point: { lat?: number | null; lng?: number | null } | null | undefined,
): LatLng | null {
  const lat = point?.lat;
  const lng = point?.lng;
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

/**
 * The middle of a few nearby points, e.g. the places of a cluster: the average
 * latitude and longitude. Longitudes are averaged relative to the first point, so
 * points either side of the antimeridian don't average out to the other side of the world.
 */
export function centroid(points: readonly [LatLng, ...LatLng[]]): LatLng {
  const [first] = points;
  let lat = 0;
  let dLng = 0;
  for (const p of points) {
    lat += p.lat;
    dLng += wrapLng(p.lng - first.lng);
  }
  return { lat: lat / points.length, lng: wrapLng(first.lng + dLng / points.length) };
}

/** A distance along the surface, in world units, as degrees of arc. */
export function unitsToDegrees(units: number) {
  return (units / GLOBE_RADIUS) * RAD2DEG;
}

/**
 * Direction (unit vector) from the Earth's centre towards a lat/lng.
 * This sets the globe's orientation (lng 0 faces +z, north is +y, east is +x),
 * so pins, arcs and the sun all go through here and can't drift apart.
 */
export function latLngToDirection(lat: number, lng: number, target = new Vector3()) {
  const la = lat * DEG2RAD;
  const lo = lng * DEG2RAD;
  const c = Math.cos(la);
  return target.set(c * Math.sin(lo), Math.sin(la), c * Math.cos(lo));
}

/** Inverse of latLngToDirection. The vector doesn't need to be unit length. */
export function directionToLatLng(v: Vector3): LatLng {
  const length = v.length();
  return {
    lat: Math.asin(clamp(v.y / length, -1, 1)) * RAD2DEG,
    lng: Math.atan2(v.x, v.z) * RAD2DEG,
  };
}

/**
 * World position of a lat/lng at a given morph (0 = globe, 1 = flat map).
 * Must stay identical to geoPosition in scene/shaders/geo.ts, so markers stay on the
 * surface in both views.
 */
export function latLngToPosition(lat: number, lng: number, morph = 0, target = new Vector3()) {
  latLngToDirection(lat, lng, target);
  return target
    .set(
      lerp(target.x, lng * DEG2RAD, morph),
      lerp(target.y, lat * DEG2RAD, morph),
      lerp(target.z, 0, morph),
    )
    .multiplyScalar(GLOBE_RADIUS);
}

/**
 * The direction the surface faces at a lat/lng, unfolding smoothly from the sphere
 * normal (morph 0) to the flat map's +z (morph 1). It interpolates the angles rather
 * than the vectors, so it never passes through zero, even for points on the far side.
 * Mirrored by geoNormal in scene/shaders/geo.ts.
 */
export function surfaceNormal(lat: number, lng: number, morph = 0, target = new Vector3()) {
  const k = 1 - morph;
  return latLngToDirection(lat * k, lng * k, target);
}

const _point = new Vector3();
const _normal = new Vector3();

/**
 * Fills a position attribute (x, y, z per vertex) from a GeoBuffer at the given morph.
 * Each vertex is lifted `height` off the surface along its normal. The buffer holds
 * plain lat/lng; they're placed in the scene's frame (see toFrame).
 * Only needs re-running while the morph or the frame is changing.
 */
export function writePositions(
  coords: GeoBuffer,
  morph: number,
  frame: ProjectionFrame = PLAIN_FRAME,
  out: Float32Array = new Float32Array(coords.length),
) {
  // A GeoBuffer holds whole triples, so i + 2 is always in it.
  for (let i = 0; i < coords.length; i += 3) {
    const { lat, lng } = toFrame(coords[i]!, coords[i + 1]!, frame);
    latLngToPosition(lat, lng, morph, _point);
    surfaceNormal(lat, lng, morph, _normal);
    _point.addScaledVector(_normal, coords[i + 2]!);
    out[i] = _point.x;
    out[i + 1] = _point.y;
    out[i + 2] = _point.z;
  }
  return out;
}

const Z_AXIS = new Vector3(0, 0, 1);

/**
 * Stands an object on the surface at a lat/lng for the given morph: moves it there,
 * lifts it `height` along the surface normal and turns its local +z to face out of
 * the surface. A flat shape built in the xy plane (like a CircleGeometry) then lies
 * on the ground in both views and unfolds together with the globe.
 */
export function placeOnSurface(
  object: Object3D,
  lat: number,
  lng: number,
  morph: number,
  height = 0,
) {
  latLngToPosition(lat, lng, morph, object.position);
  surfaceNormal(lat, lng, morph, _normal);
  object.position.addScaledVector(_normal, height);
  object.quaternion.setFromUnitVectors(Z_AXIS, _normal);
  return object;
}

/**
 * How squarely the surface at a lat/lng faces the camera: the cosine of the angle
 * between the surface normal and the direction to the camera. 1 when the camera
 * looks straight down at it, 0 edge-on at the globe's horizon, negative on the far
 * side. Use it to fade things out as they turn towards the horizon.
 */
export function cameraFacing(lat: number, lng: number, morph: number, cameraPosition: Vector3) {
  latLngToPosition(lat, lng, morph, _point);
  surfaceNormal(lat, lng, morph, _normal);
  const toCamera = _point.subVectors(cameraPosition, _point);
  const distance = toCamera.length();
  return distance === 0 ? 1 : _normal.dot(toCamera) / distance;
}

/**
 * Things on the surface fade out as it turns away from the camera: fully visible
 * while it faces the camera at least this squarely (see cameraFacing), gone at the
 * horizon. Raise it for a longer fade.
 */
const FADE_START_FACING = 0.4;

/**
 * Something fainter than this can't be tapped, so a tap near the horizon doesn't pick
 * what you can barely see.
 */
export const MIN_TAPPABLE_OPACITY = 0.25;

/**
 * The opacity of a pin (and its activity panel) at a lat/lng: 1 facing the camera, fading
 * to 0 at the horizon.
 */
export function horizonOpacity(lat: number, lng: number, morph: number, cameraPosition: Vector3) {
  return MathUtils.smoothstep(cameraFacing(lat, lng, morph, cameraPosition), 0, FADE_START_FACING);
}

/**
 * False when the point is on the far side of the globe, e.g. to hide its HTML label or
 * close its activity panel.
 */
export function isFacingCamera(lat: number, lng: number, morph: number, cameraPosition: Vector3) {
  return cameraFacing(lat, lng, morph, cameraPosition) > 0;
}

/**
 * Where a lat/lng appears on screen at the given morph, in CSS pixels from the
 * canvas's top-left corner, e.g. to put HTML next to a pin. The camera's matrices
 * must be up to date (drei's <Html> updates them before it places anything).
 */
export function latLngToScreen(
  lat: number,
  lng: number,
  morph: number,
  camera: Camera,
  screen: ScreenSize,
): ScreenPoint {
  latLngToPosition(lat, lng, morph, _point).project(camera);
  return {
    x: ((_point.x + 1) / 2) * screen.width,
    y: ((1 - _point.y) / 2) * screen.height,
  };
}
