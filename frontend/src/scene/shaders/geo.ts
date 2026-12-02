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
 * Positions are in the scene's projection frame (see toFrame in lib/geo.ts):
 * geoToFrame turns a plain lat/lng into it, geoFromFrame turns it back.
 */

import { MathUtils, type ShaderMaterial } from "three";

import { easedMorph } from "../../lib/morph";
import type { CameraState } from "../../types/map";

/** The uniforms geoGlsl's callers read each frame: the morph and the projection frame. */
export interface FrameUniforms {
  uMorph: { value: number };
  /** In radians. */
  uCentralMeridian: { value: number };
  /** In radians. */
  uOriginLat: { value: number };
}

/**
 * Writes this frame's morph and projection frame from the map store's state into a
 * shader's uniforms, and returns the eased morph. CameraRig advances the morph earlier
 * in the frame, so these are the values the camera used.
 */
export function writeFrameUniforms(
  uniforms: FrameUniforms | ShaderMaterial["uniforms"],
  s: Pick<CameraState, "morphProgress" | "centralMeridian" | "originLat">,
) {
  // A ShaderMaterial's uniforms are typed loosely; the shaders that call this declare these.
  const u = uniforms as FrameUniforms;
  const morph = easedMorph(s);
  u.uMorph.value = morph;
  u.uCentralMeridian.value = s.centralMeridian * MathUtils.DEG2RAD;
  u.uOriginLat.value = s.originLat * MathUtils.DEG2RAD;
  return morph;
}

export const geoGlsl = /* glsl */ `
  // A longitude measured from the central meridian, wrapped into [-PI, PI). Mirrors relativeLng.
  float geoRelativeLng(float lng, float centralMeridian) {
    return mod(lng - centralMeridian + PI, 2.0 * PI) - PI;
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

  // A plain (lat, lng) in the projection frame: measured from the central meridian, then
  // turned about the east–west axis so the latitude of origin lies on the frame's
  // equator. Returns (lat, lng). Mirrors toFrame.
  vec2 geoToFrame(float lat, float lng, float centralMeridian, float originLat) {
    float rel = geoRelativeLng(lng, centralMeridian);
    // Unturned (the finished flat map, and the globe at rest), skip the round trip
    // through a direction: at a pole every longitude is the same direction, so it
    // would lose the longitude, and the meridians would fan in to one point.
    if (originLat == 0.0) return vec2(lat, rel);
    vec3 d = geoDirection(lat, rel);
    float c = cos(originLat);
    float s = sin(originLat);
    vec3 r = vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
    return vec2(asin(clamp(r.y, -1.0, 1.0)), atan(r.x, r.z));
  }

  // The inverse, but the longitude stays measured from the central meridian.
  vec2 geoFromFrame(float lat, float lng, float originLat) {
    if (originLat == 0.0) return vec2(lat, lng); // as in geoToFrame
    vec3 d = geoDirection(lat, lng);
    float c = cos(originLat);
    float s = sin(originLat);
    vec3 r = vec3(d.x, d.y * c + d.z * s, -d.y * s + d.z * c);
    return vec2(asin(clamp(r.y, -1.0, 1.0)), atan(r.x, r.z));
  }
`;
