/** A point in degrees, matching Sanity's geopoint. */
export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * A GeoJSON position: longitude, latitude and maybe a height. @types/geojson types it as
 * number[], but GeoJSON (RFC 7946, 3.1.1) guarantees the first two, so a position read
 * from GeoJSON is asserted to be this where it comes in.
 */
export type LngLat = [lng: number, lat: number, ...rest: number[]];

/**
 * Flat list of (lat, lng, height) triples, in degrees and world units.
 * Used for arcs, borders and coastlines.
 */
export type GeoBuffer = Float32Array;
