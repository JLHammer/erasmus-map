/*
 * arcs.ts: curved exchange lines from Techcollege to each partner location.
 *
 * The "exchange arcs" layer draws a line from the school to every place it has
 * activities. A straight 3D line would cut through the globe, so each arc follows
 * the great circle (the shortest path over the surface) and rises off the ground
 * in the middle, higher for longer trips. The points come out as a GeoBuffer
 * (lat, lng, height), so geo.ts's writePositions can draw the same arc on the
 * globe, on the flat map and during the morph. Draw them with useLineSegments,
 * which has real line widths (plain WebGL lines are always 1px).
 */

import { MathUtils, Vector3 } from "three";

import type { GeoBuffer, LatLng } from "../../types/geo";
import { directionToLatLng, GLOBE_RADIUS, latLngToDirection } from "../map/geo";

/** Peak height for the shortest arcs, and the extra height for an arc halfway round the world. */
const MIN_ARC_HEIGHT = 0.02 * GLOBE_RADIUS;
const ARC_HEIGHT_PER_HALF_TURN = 0.35 * GLOBE_RADIUS;

const _a = new Vector3();
const _b = new Vector3();
const _p = new Vector3();

/** Angle between two points over the surface, in radians. */
export function angularDistance(from: LatLng, to: LatLng) {
  const dot = latLngToDirection(from.lat, from.lng, _a).dot(latLngToDirection(to.lat, to.lng, _b));
  return Math.acos(MathUtils.clamp(dot, -1, 1));
}

/**
 * Points along the great circle from `from` to `to` (segments + 1 points).
 * Longitudes are unwrapped so they never jump by 360° between neighbours. An arc
 * across the antimeridian therefore runs off the flat map's edge instead of
 * streaking across the whole map.
 */
export function greatCircle(from: LatLng, to: LatLng, segments: number): LatLng[] {
  latLngToDirection(from.lat, from.lng, _a);
  latLngToDirection(to.lat, to.lng, _b);
  const omega = Math.acos(MathUtils.clamp(_a.dot(_b), -1, 1));
  const sinOmega = Math.sin(omega);
  const points: LatLng[] = [];
  let prevLng = from.lng;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    if (sinOmega < 1e-6) {
      // Same point (or exactly opposite, where the path is undefined): fall back to a
      // straight blend.
      _p.lerpVectors(_a, _b, t).normalize();
    } else {
      const wa = Math.sin((1 - t) * omega) / sinOmega;
      const wb = Math.sin(t * omega) / sinOmega;
      _p.copy(_a).multiplyScalar(wa).addScaledVector(_b, wb);
    }
    const { lat, lng: wrapped } = directionToLatLng(_p);
    const lng = wrapped + Math.round((prevLng - wrapped) / 360) * 360;
    prevLng = lng;
    points.push({ lat, lng });
  }
  return points;
}

/** Peak height of an arc: short hops stay low, long-haul arcs rise higher. */
export function arcHeight(from: LatLng, to: LatLng) {
  return MIN_ARC_HEIGHT + (angularDistance(from, to) / Math.PI) * ARC_HEIGHT_PER_HALF_TURN;
}

/** An exchange arc as a GeoBuffer: the great circle, lifted in a smooth hump (sine curve). */
export function arcPoints(from: LatLng, to: LatLng, segments = 64): GeoBuffer {
  const path = greatCircle(from, to, segments);
  const peak = arcHeight(from, to);
  const out = new Float32Array(path.length * 3);
  path.forEach((p, i) => {
    out[i * 3] = p.lat;
    out[i * 3 + 1] = p.lng;
    out[i * 3 + 2] = Math.sin((i / segments) * Math.PI) * peak;
  });
  return out;
}
