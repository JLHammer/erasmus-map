/*
 * atmosphere.ts: the atmosphere's shaders (the theory is in lib/atmosphere.ts).
 *
 * atmosphereGlsl is shared with the globe's shader, so the halo and the haze on the
 * globe's edge have the same colour and follow the sun the same way.
 *
 * The halo is a sphere a little larger than the globe, drawn from the inside (only
 * its far half), added on top of what's behind. For each pixel it works out how
 * close the line of sight passes to the Earth's centre: right at the globe's edge
 * the glow is strongest, and it fades to nothing at the halo's outer edge. Lines
 * of sight that hit the globe are hidden behind it by the depth test. As this only
 * depends on the line of sight, the glow keeps its shape at any zoom.
 */

import { Color } from "three";

import {
  ATMOSPHERE_RADIUS,
  DAY_GLOW_COLOR,
  DUSK_GLOW_COLOR,
  HALO_FALLOFF,
  HALO_STRENGTH,
  NIGHT_GLOW,
} from "../../lib/atmosphere";
import { GLOBE_RADIUS } from "../../lib/geo";

/** A colour as a GLSL vec3, in the linear colour space the shaders work in. */
export function glslColor(hex: string) {
  const { r, g, b } = new Color(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}

/** A number as a GLSL float literal (GLSL needs the decimal point). */
export const glslFloat = (n: number) => n.toFixed(4);

export const atmosphereGlsl = /* glsl */ `
  // The glow's colour and brightness for air where the sun stands at sunHeight (as
  // in the globe's shader: the sine of the sun's height above the horizon there).
  // Blue in daylight, orange around sunset, nearly gone at night. High air still
  // catches the sun a little after sunset, so the glow reaches a bit into the night.
  vec3 atmosphereLight(float sunHeight) {
    float lit = max(smoothstep(-0.3, 0.15, sunHeight), ${glslFloat(NIGHT_GLOW)});
    float blue = smoothstep(-0.1, 0.3, sunHeight);
    return mix(${glslColor(DUSK_GLOW_COLOR)}, ${glslColor(DAY_GLOW_COLOR)}, blue) * lit;
  }
`;

export const haloVertexShader = /* glsl */ `
  varying vec3 vWorldPosition;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export const haloFragmentShader = /* glsl */ `
  uniform vec3 uSunDirection; // in the scene's frame (sunDirectionInFrame)
  uniform float uFade; // 1 on the globe, 0 once it has started unfolding
  varying vec3 vWorldPosition;

  const float GLOBE_RADIUS = ${glslFloat(GLOBE_RADIUS)};
  const float ATMOSPHERE_RADIUS = ${glslFloat(ATMOSPHERE_RADIUS)};

  ${atmosphereGlsl}

  void main() {
    // The line of sight's closest point to the Earth's centre (the centre is at the origin).
    vec3 ray = normalize(vWorldPosition - cameraPosition);
    vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
    float distanceToCentre = length(closest);

    // 1 just above the surface, 0 at the halo's outer edge.
    float height = (distanceToCentre - GLOBE_RADIUS) / (ATMOSPHERE_RADIUS - GLOBE_RADIUS);
    float glow = pow(clamp(1.0 - height, 0.0, 1.0), ${glslFloat(HALO_FALLOFF)});

    float sunHeight = dot(normalize(closest), uSunDirection);
    vec3 color = atmosphereLight(sunHeight) * glow * ${glslFloat(HALO_STRENGTH)} * uFade;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
