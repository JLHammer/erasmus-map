/*
 * moon.ts: the moon's fragment shader. Each pixel of the disc is a point on a ball:
 * the sun's direction lights it, which gives the real phase, and its place on the
 * moon gives the texture's pixel. The moon always turns the same side to the Earth,
 * so the texture's middle (longitude 0) faces us.
 */

import { EARTHSHINE, MOON_BRIGHTNESS } from "../../lib/sky/celestial";
import { theme } from "../../styles/theme";
import { glslColor, glslFloat } from "./glsl";

export const moonFragmentShader = /* glsl */ `
  uniform sampler2D uTexture;
  uniform vec3 uSunDirection; // in the scene's frame
  uniform vec3 uNorth; // towards the moon's north, in the scene's frame
  uniform float uFade; // the sky fade times how visible the moon is beside the sun
  varying vec2 vCorner;
  varying vec3 vRight;
  varying vec3 vUp;
  varying vec3 vToCamera;
  const float PI = 3.141592653589793;

  void main() {
    float r = length(vCorner);
    float edge = fwidth(r);
    float disc = 1.0 - smoothstep(1.0 - edge, 1.0, r);

    // The point on the ball, and which way it faces.
    vec2 p = vCorner / max(r, 1.0);
    float z = sqrt(max(1.0 - dot(p, p), 0.0));
    vec3 normal = normalize(vRight * p.x + vUp * p.y + vToCamera * z);

    // Its longitude and latitude on the moon.
    vec3 prime = normalize(vToCamera);
    vec3 north = normalize(uNorth - prime * dot(uNorth, prime));
    vec3 east = cross(north, prime);
    float lng = atan(dot(normal, east), dot(normal, prime));
    float lat = asin(clamp(dot(normal, north), -1.0, 1.0));
    vec3 surface = texture2D(uTexture, vec2(lng / (2.0 * PI) + 0.5, lat / PI + 0.5)).rgb;

    // The real moon is about equally bright all over its lit side, so it darkens only
    // close to the line between day and night.
    float lit = smoothstep(-0.05, 0.3, dot(normal, uSunDirection));
    float light = mix(${glslFloat(EARTHSHINE)}, ${glslFloat(MOON_BRIGHTNESS)}, lit);
    // The dark side is as dark as the space around it, but hides the stars behind it.
    vec3 color = ${glslColor(theme.colors.background)} * (1.0 - lit) + surface * light;

    gl_FragColor = vec4(color, disc * uFade);
    #include <colorspace_fragment>
  }
`;
