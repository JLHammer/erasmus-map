/*
 * geo.ts: types for real-world coordinates and the lines drawn on the map.
 *
 * The functions working with them live in lib/geo.ts. GeoJSON types (borders and
 * coastlines, read by lib/geoLines.ts) come from the geojson package, @types/geojson.
 */

/** A point in degrees, the same shape as Sanity's geopoint. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Flat list of (lat, lng, height) triples, in degrees and world units.
 * The common format for anything drawn as lines on the map: arcs, borders and coastlines.
 */
export type GeoBuffer = Float32Array;
