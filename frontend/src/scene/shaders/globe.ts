/*
 * globe.ts: the globe's shaders.
 *
 * One plane, bent by `uMorph` between the sphere (0) and the flat map (1). The
 * position formula is shared with the coastline and border lines (geo.ts) and
 * mirrors latLngToPosition in lib/geo.ts, so pins and lines stay on the surface
 * in both views.
 *
 * The plane is a grid in the scene's unfold frame (see toFrame in lib/geo.ts): its
 * left and right edges are the cut, its top and bottom the frame's poles. So the
 * vertices never move with the frame. Instead each pixel works out which real
 * lat/lng it shows (geoFromFrame) and samples the texture there.
 */

import { geoGlsl } from "./geo";

export const globeVertexShader = /* glsl */ `
  uniform float uMorph;
  uniform float uRadius;
  varying vec2 vFrame; // (lat, lng) in the unfold frame, radians
  const float PI = 3.141592653589793;

  ${geoGlsl}

  void main() {
    float lng = (uv.x - 0.5) * 2.0 * PI;
    float lat = (uv.y - 0.5) * PI;
    vFrame = vec2(lat, lng);

    vec3 pos = geoPosition(lat, lng, uMorph, uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const globeFragmentShader = /* glsl */ `
  uniform sampler2D uDayTexture;
  uniform float uUnfoldLng; // radians
  uniform float uUnfoldLat; // radians
  varying vec2 vFrame;
  const float PI = 3.141592653589793;

  ${geoGlsl}

  void main() {
    vec2 real = geoFromFrame(vFrame.x, vFrame.y, uUnfoldLat);
    float u = (real.y + uUnfoldLng) / (2.0 * PI) + 0.5;
    float v = real.x / PI + 0.5;

    // u jumps by a whole turn where the real longitude wraps round, which would make
    // the GPU pick the blurriest mip level along that line. The same u shifted by
    // half a turn jumps somewhere else, so per direction take whichever of the two
    // changes smoothly (Tarini's trick). The texture repeats sideways.
    float uShifted = fract(u + 0.5);
    vec2 duA = vec2(dFdx(u), dFdy(u));
    vec2 duB = vec2(dFdx(uShifted), dFdy(uShifted));
    vec2 du = vec2(
      abs(duA.x) < abs(duB.x) ? duA.x : duB.x,
      abs(duA.y) < abs(duB.y) ? duA.y : duB.y
    );
    vec2 dv = vec2(dFdx(v), dFdy(v));
    gl_FragColor = textureGrad(uDayTexture, vec2(u, v), vec2(du.x, dv.x), vec2(du.y, dv.y));
    #include <colorspace_fragment>
  }
`;
