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
