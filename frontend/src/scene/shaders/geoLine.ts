/*
 * geoLine.ts: makes drei's <Line segments> unfold with the globe.
 *
 * A <Line> normally takes x/y/z points. GeoLines gives it (lat, lng, height)
 * points instead, straight from geoLineSegments, and this patch turns them into
 * positions in the vertex shader with the same formula as the globe (geo.ts).
 * The morph then costs one uniform per frame, instead of recomputing tens of
 * thousands of points in JavaScript (about 16 ms per frame for the 50m data).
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

const geoLinePars = /* glsl */ `
  uniform float uMorph;
  uniform float uRadius;

  ${geoGlsl}

  // A (lat, lng, height) point, in degrees and world units, to its position at the
  // current morph, lifted off the surface along the normal.
  vec3 geoLinePoint(vec3 p) {
    float lat = radians(p.x);
    float lng = radians(p.y);
    return geoPosition(lat, lng, uMorph, uRadius) + geoNormal(lat, lng, uMorph) * p.z;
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

/**
 * Turns a <Line>'s LineMaterial into one that reads (lat, lng, height) points.
 * Returns the morph uniform: set its value every frame. Calling it again on the
 * same material returns the same uniform (React runs effects twice in dev).
 */
export function makeGeoLineMaterial(material: ShaderMaterial): { value: number } {
  if (!material.uniforms.uMorph) {
    let shader = material.vertexShader;
    shader = replaceOnce(shader, MAIN, `${geoLinePars}\n${MAIN}`);
    shader = replaceOnce(
      shader,
      START,
      START.replace("instanceStart", "geoLinePoint( instanceStart )"),
    );
    shader = replaceOnce(shader, END, END.replace("instanceEnd", "geoLinePoint( instanceEnd )"));

    material.uniforms.uMorph = { value: 0 };
    material.uniforms.uRadius = { value: GLOBE_RADIUS };
    material.vertexShader = shader;
    material.needsUpdate = true;
  }
  return material.uniforms.uMorph;
}
