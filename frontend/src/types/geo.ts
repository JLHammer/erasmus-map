/** A point in degrees, matching Sanity's geopoint. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Flat list of (lat, lng, height) triples, in degrees and world units.
 * Used for arcs, borders and coastlines.
 */
export type GeoBuffer = Float32Array;
