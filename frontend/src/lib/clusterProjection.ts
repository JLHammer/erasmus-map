/*
 * clusterProjection.ts: lays out positions for supercluster the way the map shows them.
 *
 * Supercluster measures distances on a Web Mercator map, which spreads places
 * further apart the further north they are (by 1 / cos(latitude)): at 60°N twice
 * as far as at the equator. Our map isn't Mercator, so clusters in Scandinavia would
 * split while their pins still overlap. Supercluster has no option for another
 * projection, but its Mercator formulas can be undone: we hand it "longitudes and
 * latitudes" chosen so that, after its Mercator step, they land exactly where we
 * want them, and turn its results back the same way.
 *
 * Where we want them depends on the view (see ClusterFrame):
 * - globe: an azimuthal equidistant projection around the camera's centre, which
 *   keeps true distances from the centre and nearly true ones around it. Near the
 *   middle of the screen that matches what you see to within a few per cent.
 * - flat: the flat map's own equirectangular layout, measured from the unfold
 *   longitude (see relativeLng), which matches the screen exactly.
 *
 * Both are planes measured in radians of arc on a unit globe, so a full turn is 2π,
 * the same width supercluster's world has at zoom 0. zoomFromAltitude in zoom.ts uses
 * that same scale, so supercluster's `radius` stays in screen pixels.
 */

import { MathUtils } from "three";

import type { ClusterFrame } from "../types/clusters";
import type { LatLng } from "../types/geo";
import { relativeLng, wrapLng } from "./geo";

const { DEG2RAD, RAD2DEG, clamp } = MathUtils;

/** Just short of the far side of the globe, where the azimuthal projection has no direction. */
const MAX_ARC = Math.PI - 1e-6;

/** A position on the plane for this frame, in radians. y points north. */
function toPlane(p: LatLng, frame: ClusterFrame): [number, number] {
  if (frame.view === "flat") {
    return [relativeLng(p.lng, frame.centralMeridian) * DEG2RAD, p.lat * DEG2RAD];
  }
  const lat0 = frame.center.lat * DEG2RAD;
  const lat = p.lat * DEG2RAD;
  const dLng = relativeLng(p.lng, frame.center.lng) * DEG2RAD;
  const cosArc = clamp(
    Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(dLng),
    -1,
    1,
  );
  const arc = Math.min(Math.acos(cosArc), MAX_ARC); // distance from the centre
  const k = arc < 1e-9 ? 1 : arc / Math.sin(arc);
  return [
    k * Math.cos(lat) * Math.sin(dLng),
    k * (Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(dLng)),
  ];
}

/** Inverse of toPlane. */
function fromPlane([x, y]: [number, number], frame: ClusterFrame): LatLng {
  if (frame.view === "flat") {
    return { lat: y * RAD2DEG, lng: wrapLng(x * RAD2DEG + frame.centralMeridian) };
  }
  const arc = Math.hypot(x, y);
  if (arc < 1e-12) return { ...frame.center };
  const lat0 = frame.center.lat * DEG2RAD;
  const sinArc = Math.sin(arc);
  const cosArc = Math.cos(arc);
  const lat = Math.asin(
    clamp(cosArc * Math.sin(lat0) + (y * sinArc * Math.cos(lat0)) / arc, -1, 1),
  );
  const dLng = Math.atan2(x * sinArc, arc * Math.cos(lat0) * cosArc - y * Math.sin(lat0) * sinArc);
  return { lat: lat * RAD2DEG, lng: wrapLng(frame.center.lng + dLng * RAD2DEG) };
}

/**
 * The [lng, lat] to give supercluster for a position, so that its Mercator step puts
 * it at our plane position: x = lng / 360 + 0.5 is linear already, and for y,
 * Mercator's ln((1 + sin φ) / (1 − sin φ)) / 2 equals the plane's y when sin φ = tanh(y).
 */
export function toClusterSpace(p: LatLng, frame: ClusterFrame): [number, number] {
  const [x, y] = toPlane(p, frame);
  return [x * RAD2DEG, Math.asin(Math.tanh(y)) * RAD2DEG];
}

/** Inverse of toClusterSpace: a position supercluster returns (e.g. a cluster's middle) as a real lat/lng. */
export function fromClusterSpace([lng, lat]: readonly number[], frame: ClusterFrame): LatLng {
  return fromPlane([lng * DEG2RAD, Math.atanh(Math.sin(lat * DEG2RAD))], frame);
}
