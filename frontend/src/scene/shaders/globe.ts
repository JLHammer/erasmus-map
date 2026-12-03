/*
 * globe.ts: the globe's shaders.
 *
 * One plane, bent by `uMorph` between the sphere (0) and the flat map (1). The
 * position formula is shared with the coastline and border lines (geo.ts) and
 * mirrors latLngToPosition in lib/geo.ts, so pins and lines stay on the surface
 * in both views.
 *
 * The plane is a grid in the scene's projection frame (see toFrame in lib/geo.ts): its
 * left and right edges are the cut, its top and bottom the frame's poles. So the
 * vertices never move with the frame. Instead each pixel works out which real
 * lat/lng it shows (geoFromFrame) and samples the textures there.
 *
 * Day and night: from that real lat/lng each pixel also knows which way the
 * ground faces, and compares it with the direction of the sun (uSunDirection,
 * from lib/sun.ts). Facing the sun it shows the day texture; facing away, a
 * dimmed day texture with the city lights on top; in between, a soft twilight
 * band. As it uses the real position, the night side sits in the same place on
 * the globe, on the flat map and during the morph.
 *
 * Map brightness: the day texture can be dimmed (uMapBrightness, see
 * lib/mapBrightness.ts), so pins and names read better over bright land. It keeps its
 * colours. It's dimmed before day and night are blended: the night side is the same
 * picture made darker, so the land dims on both sides. The city lights don't.
 *
 * Atmosphere: towards the globe's edge a haze in the air's colour is added on top
 * (atmosphereGlsl, shared with the halo around the globe), lit by the same sun.
 * It fades out as the globe unfolds.
 */

import { HAZE_FALLOFF, HAZE_STRENGTH } from "../../lib/atmosphere";
import { atmosphereGlsl } from "./atmosphere";
import { geoGlsl } from "./geo";
import { glslFloat } from "./glsl";

export const globeVertexShader = /* glsl */ `
  uniform float uMorph;
  uniform float uRadius;
  varying vec2 vFrame; // (lat, lng) in the projection frame, radians
  varying vec3 vPosition; // in the scene (the globe mesh isn't moved, so local = world)
  varying vec3 vNormal;
  const float PI = 3.141592653589793;

  ${geoGlsl}

  void main() {
    float lng = (uv.x - 0.5) * 2.0 * PI;
    float lat = (uv.y - 0.5) * PI;
    vFrame = vec2(lat, lng);

    vec3 pos = geoPosition(lat, lng, uMorph, uRadius);
    vPosition = pos;
    vNormal = geoNormal(lat, lng, uMorph);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const globeFragmentShader = /* glsl */ `
  uniform sampler2D uDayTexture;
  uniform sampler2D uNightTexture;
  uniform float uCentralMeridian; // radians
  uniform float uOriginLat; // radians
  uniform vec3 uSunDirection; // unit vector, Earth's centre to the sun
  uniform float uNightBrightness; // how much of the day texture still shows at night
  uniform float uCityLights; // strength of the city lights
  uniform float uTwilight; // half the twilight band's width, as a sine of the sun's height
  uniform float uAtmosphere; // how visible the haze on the edge is (atmosphereFade)
  uniform float uMapBrightness; // a factor on the day texture, 1 as it is
  varying vec2 vFrame;
  varying vec3 vPosition;
  varying vec3 vNormal;
  const float PI = 3.141592653589793;

  ${geoGlsl}
  ${atmosphereGlsl}

  void main() {
    vec2 real = geoFromFrame(vFrame.x, vFrame.y, uOriginLat);

    // The sun's height above the horizon here, as a sine: 1 straight overhead, 0 at
    // sunrise and sunset, negative at night. Smoothed into 0 (night) to 1 (day).
    float sunHeight = dot(geoDirection(real.x, real.y + uCentralMeridian), uSunDirection);
    float daylight = smoothstep(-uTwilight, uTwilight, sunHeight);

    float u = (real.y + uCentralMeridian) / (2.0 * PI) + 0.5;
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
    vec2 gradX = vec2(du.x, dv.x);
    vec2 gradY = vec2(du.y, dv.y);
    vec3 day = textureGrad(uDayTexture, vec2(u, v), gradX, gradY).rgb;
    vec3 lights = textureGrad(uNightTexture, vec2(u, v), gradX, gradY).rgb;

    // Dimmed, keeping its colours (lib/mapBrightness.ts). 1 leaves it as it is.
    day *= uMapBrightness;

    // At night the countries stay visible, just dimmer, with the city lights on top.
    vec3 night = day * uNightBrightness + lights * uCityLights;
    vec3 color = mix(night, day, daylight);

    // Haze towards the globe's edge, where the line of sight skims through more air:
    // 0 where the ground faces the camera, 1 at the very edge.
    vec3 toCamera = normalize(cameraPosition - vPosition);
    float edge = 1.0 - max(dot(normalize(vNormal), toCamera), 0.0);
    float haze = pow(edge, ${glslFloat(HAZE_FALLOFF)}) * ${glslFloat(HAZE_STRENGTH)} * uAtmosphere;
    color += atmosphereLight(sunHeight) * haze;

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;
