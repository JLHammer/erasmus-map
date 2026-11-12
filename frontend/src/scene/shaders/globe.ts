/*
 * globe.ts: the globe's shaders.
 *
 * One plane, bent by `uMorph` between the sphere (0) and the flat map (1). The
 * position formula is shared with the coastline and border lines (geo.ts) and
 * mirrors latLngToPosition in lib/geo.ts, so pins and lines stay on the surface
 * in both views.
 */

import { geoGlsl } from "./geo";

export const globeVertexShader = /* glsl */ `
  uniform float uMorph;
  uniform float uRadius;
  varying vec2 vUv;
  const float PI = 3.141592653589793;

  ${geoGlsl}

  void main() {
    vUv = uv;
    float lng = (uv.x - 0.5) * 2.0 * PI;
    float lat = (uv.y - 0.5) * PI;

    vec3 pos = geoPosition(lat, lng, uMorph, uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const globeFragmentShader = /* glsl */ `
  uniform sampler2D uDayTexture;
  varying vec2 vUv;

  void main() {
    gl_FragColor = texture2D(uDayTexture, vUv);
    #include <colorspace_fragment>
  }
`;
