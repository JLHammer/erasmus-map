/*
 * sun.ts: the sun's fragment shader: a white disc in a soft, warm glow, added on top
 * of the stars. No texture: from space the sun is too bright to show a surface.
 */

import { SUN_GLOW_RADII, SUN_GLOW_STRENGTH } from "../../lib/sky/celestial";
import { theme } from "../../styles/theme";
import { glslColor, glslFloat } from "./glsl";

export const sunFragmentShader = /* glsl */ `
  uniform float uFade; // 1 on the globe, 0 on the flat map or switched off
  varying vec2 vCorner;

  // A different number from 0 to 1 for every pixel.
  float noise(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    float fromCenter = length(vCorner);
    float radii = fromCenter * ${glslFloat(SUN_GLOW_RADII)}; // 1 at the disc's edge
    float disc = 1.0 - smoothstep(0.9, 1.05, radii);

    // Bright at the disc's edge, falling off quickly and then slowly, to exactly
    // nothing at the square's edge.
    float toEdge = max(1.0 - fromCenter, 0.0);
    float glow = toEdge * toEdge / (0.4 + 0.6 * radii * radii);

    vec3 color = ${glslColor(theme.colors.sun)} * disc
      + ${glslColor(theme.colors.sunGlow)} * glow * ${glslFloat(SUN_GLOW_STRENGTH)} * (1.0 - disc);
    gl_FragColor = vec4(color * uFade, 1.0);
    #include <colorspace_fragment>
    // A little noise, so the faint glow has no visible rings. Only inside the glow.
    gl_FragColor.rgb += (noise(gl_FragCoord.xy) - 0.5) / 255.0 * step(0.002, glow * uFade);
  }
`;
