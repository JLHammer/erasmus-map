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
 * hides the one segment that crosses it. The result is a GeoBuffer of (lat, lng, height) points, which
 * scene/GeoLines.tsx passes straight to the line shader, so the lines morph
 * together with the globe.
 */

import type { Feature, Geometry, Position } from "geojson";

import type { GeoBuffer } from "../types/geo";

/** Max length of one drawn segment, in degrees. Smaller = smoother curves, more vertices. */
const MAX_SEGMENT_DEG = 2;

/** Lift off the surface, so lines don't flicker against the globe texture (z-fighting). */
export const GEO_LINE_HEIGHT = 0.001;

/**
 * The part of a GeoJSON FeatureCollection this file reads: each feature's geometry.
 * A full FeatureCollection fits, and so does a bare { features: [{ geometry }] }.
 */
type GeometryCollectionLike = { features: readonly Pick<Feature<Geometry | null>, "geometry">[] };

/**
 * Every line (ring or line string) in a geometry, as lists of [lng, lat].
 * Points and geometry collections have no lines to draw, so they give none.
 */
function linesOf(geometry: Geometry | null): Position[][] {
  if (!geometry) return [];
  switch (geometry.type) {
    case "LineString":
      return [geometry.coordinates];
    case "MultiLineString":
    case "Polygon":
      return geometry.coordinates;
    case "MultiPolygon":
      return geometry.coordinates.flat();
    default:
      return [];
  }
}

/**
 * Converts GeoJSON features to a GeoBuffer of line segments: every two vertices
 * are one segment, ready for drei's <Line segments> (real line widths, unlike
 * THREE.LineSegments, which is always 1px). Segments are split
 * linearly in lat/lng, so they match the flat map exactly and the globe closely.
 */
export function geoLineSegments(
  collection: GeometryCollectionLike,
  height = GEO_LINE_HEIGHT,
): GeoBuffer {
  const out: number[] = [];

  for (const feature of collection.features) {
    for (const line of linesOf(feature.geometry)) {
      for (let i = 1; i < line.length; i++) {
        const [lng0, lat0] = line[i - 1];
        const [rawLng1, lat1] = line[i];
        // Across the antimeridian, go the short way: 179° to -179° becomes 179° to 181°.
        const lng1 = lng0 + (((((rawLng1 - lng0 + 180) % 360) + 360) % 360) - 180);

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
