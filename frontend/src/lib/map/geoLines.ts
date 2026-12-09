/*
 * geoLines.ts: country borders and coastlines from GeoJSON.
 *
 * Borders and coastlines come as GeoJSON (e.g. Natural Earth), which lists
 * outlines as lng/lat points that can be far apart. Drawn as straight 3D lines,
 * long segments would cut through the globe. This file turns the GeoJSON into line
 * segments and splits long ones into short steps so they hug the curved surface.
 * A segment across the antimeridian (e.g. 179° to -179°) is kept and goes the short
 * way, with longitudes past ±180 where needed. Where the flat map is cut open (the
 * frame's antimeridian, opposite the central meridian) depends on the view switch
 * (see relativeLng), so the line shader, not this file,
 * hides the one segment that crosses it. The result is a GeoBuffer of (lat, lng, height)
 * points, which scene/GeoLines.tsx passes straight to the line shader, so the lines morph
 * together with the globe.
 *
 * Borders that aren't settled (disputed, ceasefire lines) are dashed, as on most maps.
 * The gaps are cut here, so the line shader draws them like any other line.
 */

import type { Feature, GeoJsonProperties, Geometry } from "geojson";
import { MathUtils } from "three";

import type { GeoBuffer, LngLat } from "../../types/geo";
import { wrapLng } from "./geo";

/** Max length of one drawn segment, in degrees. Smaller = smoother curves, more vertices. */
const MAX_SEGMENT_DEG = 2;

/** Lift off the surface, so lines don't flicker against the globe texture (z-fighting). */
export const GEO_LINE_HEIGHT = 0.001;

/**
 * Length of a dash plus the gap after it, in degrees of arc (about 28 km), half each.
 * A line has at least two dashes, so a short one gets shorter dashes.
 */
const DASH_PERIOD_DEG = 0.25;

/** The part of a GeoJSON Feature this file reads: its geometry, and its properties if it has any. */
interface FeatureLike extends Pick<Feature<Geometry | null>, "geometry"> {
  properties?: GeoJsonProperties;
}

/**
 * The part of a GeoJSON FeatureCollection this file reads. A full FeatureCollection fits,
 * and so does a bare { features: [{ geometry }] }.
 */
interface GeometryCollectionLike {
  features: readonly FeatureLike[];
}

/**
 * True for a border Natural Earth doesn't class as an international boundary: disputed,
 * indefinite or a line of control. Other lines (coastlines, the graticule) have no class.
 */
function isUnsettled(properties: GeoJsonProperties | undefined) {
  const type: unknown = properties?.FEATURECLA;
  return typeof type === "string" && !type.startsWith("International boundary");
}

/** Distance between two nearby [lng, lat] points, in degrees of arc. */
function arcDegrees([lng0, lat0]: LngLat, [lng1, lat1]: LngLat) {
  const dLng = wrapLng(lng1 - lng0) * Math.cos(((lat0 + lat1) / 2) * MathUtils.DEG2RAD);
  return Math.hypot(dLng, lat1 - lat0);
}

/** A line's steps: each point with the one after it. */
function stepsOf(line: readonly LngLat[]) {
  const steps: [from: LngLat, to: LngLat][] = [];
  for (const [i, to] of line.entries()) {
    const from = line[i - 1];
    if (from) steps.push([from, to]);
  }
  return steps;
}

/** Cuts a line into dashes of equal length, with one at each end. */
function dashes(line: readonly LngLat[]): LngLat[][] {
  const steps = stepsOf(line).map(([from, to]) => ({ from, to, length: arcDegrees(from, to) }));
  const total = steps.reduce((sum, step) => sum + step.length, 0);
  const count = Math.max(2, Math.round(total / DASH_PERIOD_DEG));
  // Dashes and the gaps between them take turns: one gap fewer than dashes.
  const part = total / (2 * count - 1);

  const out: LngLat[][] = Array.from({ length: count }, () => []);
  let start = 0; // how far along the line the current piece starts
  for (const {
    from: [lng0, lat0],
    to: [lng1, lat1],
    length,
  } of steps) {
    const end = start + length;
    const dLng = wrapLng(lng1 - lng0);
    const dLat = lat1 - lat0;
    const pointAt = (distance: number): LngLat => {
      const t = (distance - start) / length;
      return [lng0 + dLng * t, lat0 + dLat * t];
    };
    for (const [n, dash] of out.entries()) {
      const from = Math.max(start, 2 * n * part);
      const to = Math.min(end, (2 * n + 1) * part);
      if (from >= to) continue; // this piece has no part of that dash
      if (dash.length === 0) dash.push(pointAt(from));
      dash.push(pointAt(to));
    }
    start = end;
  }
  return out;
}

/**
 * Every line (ring or line string) in a geometry, as lists of [lng, lat].
 * Points and geometry collections have no lines to draw, so they give none.
 */
function linesOf(geometry: Geometry | null): LngLat[][] {
  if (!geometry) return [];
  // Each `as` only says what LngLat does: GeoJSON positions have at least two numbers.
  switch (geometry.type) {
    case "LineString":
      return [geometry.coordinates as LngLat[]];
    case "MultiLineString":
    case "Polygon":
      return geometry.coordinates as LngLat[][];
    case "MultiPolygon":
      return geometry.coordinates.flat() as LngLat[][];
    default:
      return [];
  }
}

/**
 * Converts GeoJSON features to a GeoBuffer of line segments: every two vertices
 * are one segment, ready for drei's <Line segments> (real line widths, unlike
 * THREE.LineSegments, which is always 1px). Segments are split
 * linearly in lat/lng, so they match the flat map exactly and the globe closely.
 * Borders that aren't settled come out dashed.
 */
export function geoLineSegments(
  collection: GeometryCollectionLike,
  height = GEO_LINE_HEIGHT,
): GeoBuffer {
  const out: number[] = [];

  for (const feature of collection.features) {
    const whole = linesOf(feature.geometry);
    const lines = isUnsettled(feature.properties) ? whole.flatMap(dashes) : whole;
    for (const line of lines) {
      for (const [[lng0, lat0], [rawLng1, lat1]] of stepsOf(line)) {
        // Across the antimeridian, go the short way: 179° to -179° becomes 179° to 181°.
        const lng1 = lng0 + wrapLng(rawLng1 - lng0);

        const steps = Math.max(
          1,
          Math.ceil(Math.max(Math.abs(lng1 - lng0), Math.abs(lat1 - lat0)) / MAX_SEGMENT_DEG),
        );
        for (let s = 0; s < steps; s++) {
          const t0 = s / steps;
          const t1 = (s + 1) / steps;
          out.push(
            lat0 + (lat1 - lat0) * t0,
            lng0 + (lng1 - lng0) * t0,
            height,
            lat0 + (lat1 - lat0) * t1,
            lng0 + (lng1 - lng0) * t1,
            height,
          );
        }
      }
    }
  }
  return new Float32Array(out);
}
