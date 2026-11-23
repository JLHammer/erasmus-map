/*
 * geoLine.ts: makes drei's <Line segments> unfold with the globe.
 *
 * A <Line> normally takes x/y/z points. GeoLines gives it (lat, lng, height)
 * points instead, straight from geoLineSegments, and this patch turns them into
 * positions in the vertex shader with the same formula as the globe (geo.ts).
 * The morph then costs one uniform per frame, instead of recomputing tens of
 * thousands of points in JavaScript (about 16 ms per frame for the 50m data).
 *
 * The points hold plain lat/lng, placed in the scene's projection frame (see toFrame in
 * lib/geo.ts). Wherever the cut falls, one short segment crosses it and would streak
 * across the whole map, and segments right by the frame's poles get stretched along
 * its top or bottom edge. So once the globe starts to unfold, a segment whose ends
 * are far apart in frame longitude is moved outside the screen. On the globe itself
 * nothing is hidden, so there are no gaps when the user turns round to where the cut was.
 *
 * It edits the shader text of three-stdlib's LineMaterial (which drei uses), so it
 * checks that the lines it replaces are still there and fails loudly if an update
 * changed them.
 */

import type { ShaderMaterial } from "three";

import { GLOBE_RADIUS } from "../../lib/geo";
import { geoGlsl } from "./geo";

const MAIN = "void main() {";
const START = "vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );";
const END = "vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );";
const OUTPUT = "gl_Position = clip;";

const geoLinePars = /* glsl */ `
  uniform float uMorph;
  uniform float uRadius;
  uniform float uCentralMeridian; // radians
  uniform float uOriginLat; // radians

  ${geoGlsl}

  // A (lat, lng, height) point, in degrees and world units, to its position at the
  // current morph, lifted off the surface along the normal.
  vec3 geoLinePoint(vec3 p) {
    vec2 f = geoToFrame(radians(p.x), radians(p.y), uCentralMeridian, uOriginLat);
    return geoPosition(f.x, f.y, uMorph, uRadius) + geoNormal(f.x, f.y, uMorph) * p.z;
  }

  // True for a segment that would streak: its ends are far apart in frame longitude,
  // though a segment is at most a couple of degrees long. That's the one across the
  // frame's antimeridian (the cut), or one right by a frame pole.
  bool geoCrossesAntimeridian(vec3 a, vec3 b) {
    float lngA = geoToFrame(radians(a.x), radians(a.y), uCentralMeridian, uOriginLat).y;
    float lngB = geoToFrame(radians(b.x), radians(b.y), uCentralMeridian, uOriginLat).y;
    return abs(lngB - lngA) > 0.5;
  }
`;

function replaceOnce(source: string, search: string, replacement: string) {
  const count = source.split(search).length - 1;
  if (count !== 1) {
    throw new Error(
      `geoLine shader patch: expected "${search}" once in LineMaterial, found it ${count} times. Has three-stdlib changed its line shader?`,
    );
  }
  return source.replace(search, () => replacement);
}

/** The uniforms the patched line shader reads. Set their values every frame. */
export interface GeoLineUniforms {
  uMorph: { value: number };
  /** In radians. */
  uCentralMeridian: { value: number };
  /** In radians. */
  uOriginLat: { value: number };
}

/**
 * Turns a <Line>'s LineMaterial into one that reads (lat, lng, height) points.
 * Returns its uniforms. Calling it again on the same material returns the same
 * uniforms (React runs effects twice in dev).
 */
export function makeGeoLineMaterial(material: ShaderMaterial): GeoLineUniforms {
  if (!material.uniforms.uMorph) {
    let shader = material.vertexShader;
    shader = replaceOnce(shader, MAIN, `${geoLinePars}\n${MAIN}`);
    shader = replaceOnce(
      shader,
      START,
      START.replace("instanceStart", "geoLinePoint( instanceStart )"),
    );
    shader = replaceOnce(shader, END, END.replace("instanceEnd", "geoLinePoint( instanceEnd )"));
    // Outside the clip volume on every corner, so the segment's quad is dropped.
    shader = replaceOnce(
      shader,
      OUTPUT,
      `${OUTPUT}\n if ( uMorph > 0.0 && geoCrossesAntimeridian( instanceStart, instanceEnd ) ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );`,
    );

    material.uniforms.uMorph = { value: 0 };
    material.uniforms.uCentralMeridian = { value: 0 };
    material.uniforms.uOriginLat = { value: 0 };
    material.uniforms.uRadius = { value: GLOBE_RADIUS };
    material.vertexShader = shader;
    material.needsUpdate = true;
  }
  const { uMorph, uCentralMeridian, uOriginLat } = material.uniforms;
  return { uMorph, uCentralMeridian, uOriginLat };
}
