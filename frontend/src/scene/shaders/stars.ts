/*
 * stars.ts: the star background's shaders (the stars themselves are in lib/sky/stars.ts).
 *
 * Each star is one point. Its position is a direction on the sky, turned into the
 * scene by uSky. Stars are so far away that moving the camera never shifts them, so
 * only the camera's rotation is applied, not its position, and every star is pushed
 * to the very back of the depth range: the globe hides whatever is behind it.
 */

import { STAR_BRIGHTNESS } from "../../lib/sky/stars";
import { glslFloat } from "./glsl";

export const starsVertexShader = /* glsl */ `
  uniform mat3 uSky; // sky to scene (skyRotation)
  uniform float uFade; // 1 on the globe, 0 on the flat map or switched off
  uniform float uPixelRatio;
  attribute vec3 aColor; // already scaled by the star's brightness
  attribute float aSize; // in CSS pixels
  varying vec3 vColor;

  void main() {
    vec3 view = mat3(viewMatrix) * (uSky * position);
    gl_Position = projectionMatrix * vec4(view, 1.0);
    gl_Position.z = gl_Position.w * 0.99999; // as far back as possible

    gl_PointSize = aSize * uPixelRatio;
    vColor = aColor * ${glslFloat(STAR_BRIGHTNESS)} * uFade;
  }
`;

export const starsFragmentShader = /* glsl */ `
  varying vec3 vColor;

  void main() {
    // A small soft dot rather than a hard square.
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float disc = 1.0 - smoothstep(0.3, 1.0, d);
    gl_FragColor = vec4(vColor * disc, 1.0);
    #include <colorspace_fragment>
  }
`;
