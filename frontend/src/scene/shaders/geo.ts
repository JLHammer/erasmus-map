/*
 * geo.ts: the lat/lng → position formulas in GLSL, shared by every shader that
 * unfolds with the globe: the globe itself and the coastline and border lines.
 *
 * Mirrors latLngToDirection, latLngToPosition and surfaceNormal in lib/geo.ts,
 * which place pins on the CPU. Change one and you must change the other, or things
 * drift off the surface.
 *
 * Angles are in radians. It doesn't define PI, because shaders that include three's
 * <common> chunk already have one.
 */

export const geoGlsl = /* glsl */ `
  // Unit vector from the Earth's centre: lng 0 faces +z, north is +y, east is +x.
  vec3 geoDirection(float lat, float lng) {
    return vec3(cos(lat) * sin(lng), sin(lat), cos(lat) * cos(lng));
  }

  // Position at a morph (0 = globe, 1 = flat map).
  vec3 geoPosition(float lat, float lng, float morph, float radius) {
    vec3 flatPos = vec3(lng, lat, 0.0); // "flat" is a reserved word in GLSL 3
    return mix(geoDirection(lat, lng), flatPos, morph) * radius;
  }

  // The direction the surface faces at a morph, interpolating the angles (see surfaceNormal).
  vec3 geoNormal(float lat, float lng, float morph) {
    float k = 1.0 - morph;
    return geoDirection(lat * k, lng * k);
  }
`;
