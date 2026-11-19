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
 *
 * Positions are in the scene's unfold frame (see toFrame in lib/geo.ts):
 * geoToFrame turns a plain lat/lng into it, geoFromFrame turns it back.
 */

export const geoGlsl = /* glsl */ `
  // A longitude measured from the unfold longitude, wrapped into [-PI, PI). Mirrors relativeLng.
  float geoRelativeLng(float lng, float unfoldLng) {
    return mod(lng - unfoldLng + PI, 2.0 * PI) - PI;
  }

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

  // A plain (lat, lng) in the unfold frame: measured from the unfold longitude, then
  // turned about the east–west axis so the unfold latitude lies on the frame's
  // equator. Returns (lat, lng). Mirrors toFrame.
  vec2 geoToFrame(float lat, float lng, float unfoldLng, float unfoldLat) {
    vec3 d = geoDirection(lat, geoRelativeLng(lng, unfoldLng));
    float c = cos(unfoldLat);
    float s = sin(unfoldLat);
    vec3 r = vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
    return vec2(asin(clamp(r.y, -1.0, 1.0)), atan(r.x, r.z));
  }

  // The inverse, but the longitude stays measured from the unfold longitude.
  vec2 geoFromFrame(float lat, float lng, float unfoldLat) {
    vec3 d = geoDirection(lat, lng);
    float c = cos(unfoldLat);
    float s = sin(unfoldLat);
    vec3 r = vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c);
    return vec2(asin(clamp(r.y, -1.0, 1.0)), atan(r.x, r.z));
  }
`;
