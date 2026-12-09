/*
 * globe.ts: the globe's shaders.
 *
 * One plane, bent by `uMorph` between the sphere (0) and the flat map (1). The
 * position formula is shared with the coastline and border lines (geo.ts) and
 * mirrors latLngToPosition in lib/map/geo.ts, so pins and lines stay on the surface
 * in both views.
 *
 * The plane is a grid in the scene's projection frame (see toFrame in lib/map/geo.ts): its
 * left and right edges are the cut, its top and bottom the frame's poles. So the
 * vertices never move with the frame. Instead each pixel works out which real
 * lat/lng it shows (geoFromFrame) and samples the textures there.
 *
 * Day and night: from that real lat/lng each pixel also knows which way the
 * ground faces, and compares it with the direction of the sun (uSunDirection,
 * from lib/sky/sun.ts). Facing the sun it shows the day texture; facing away, a
 * dimmed day texture with the city lights on top; in between, a soft twilight
 * band. As it uses the real position, the night side sits in the same place on
 * the globe, on the flat map and during the morph.
 *
 * Map brightness: the day texture can be dimmed (uMapBrightness, see
 * the settings panel's slider in lib/overlay/settings.ts), so pins and names read better over bright land. It keeps its
 * colours. It's dimmed before day and night are blended: the night side is the same
 * picture made darker, so the land dims on both sides. The city lights don't.
 *
 * Ocean brightness: the sea alone can be dimmed further (uOceanBrightness, the slider
 * below the map brightness), so the land stands out. The green channel of uCloudTexture
 * is a land mask, 1 on land and 0 on water, lakes included. It's dimmed before the
 * clouds go on, so the clouds over the sea stay white.
 *
 * Clouds: one fixed picture of clouds (the blue channel of uCloudTexture, see
 * lib/map/clouds.ts) whitens the day texture, before it's dimmed and before day and night
 * are blended. So they're part of the ground: the pins, names and lines are drawn over
 * them, at night they darken with the land and hide part of the city lights under
 * them, and they come along onto the flat map. uClouds fades them with the dock's
 * switch, the zoom and the morph; uNightClouds thins them out a little on the night side.
 *
 * Climate zones (the heatmap setting): a hue by real latitude, hot at the equator and
 * cold at the poles, following the season (lib/map/heatmap.ts). Each pixel keeps its
 * brightness and takes the zone's hue, after day and night are blended, so the night
 * side stays dark; uNightHeat thins it there so the city lights keep their colour. It's
 * part of the ground like the clouds, under the pins, names and lines. uHeat fades it
 * with the dock's switch.
 *
 * Atmosphere: towards the globe's edge a haze in the air's colour is added on top
 * (atmosphereGlsl, shared with the halo around the globe), lit by the same sun.
 * It fades out as the globe unfolds.
 */

import { HAZE_FALLOFF, HAZE_STRENGTH } from "../../lib/map/atmosphere";
import { CLOUD_LIGHTS_HIDDEN, CLOUD_OPACITY, CLOUD_THRESHOLD } from "../../lib/map/clouds";
import { HEAT_BANDS, HEAT_BLEND_DEG, HEAT_OPACITY } from "../../lib/map/heatmap";
import { atmosphereGlsl } from "./atmosphere";
import { geoGlsl } from "./geo";
import { glslColor, glslFloat } from "./glsl";

/**
 * The land mask (the green channel of uCloudTexture: 1 on land, 0 on water) is cut
 * between these two values, so the coast fades over a pixel or two instead of
 * stepping. The mask is almost black and white, so the exact values matter little.
 */
const LAND_MASK_EDGE = [0.3, 0.7] as const;

/**
 * heatColor(lat, sunLat): the climate zones' colour at a latitude, with the sun overhead
 * at sunLat, both in degrees north (lib/map/heatmap.ts). The band comes from the distance to
 * the equator, with a narrow blend where two meet; the colour inside it from the
 * distance to the sun's latitude, warm side to cold side, so it follows the season.
 *
 * withLuminance(color, l): the colour at another brightness, keeping its hue and
 * saturation: the "color" blend mode of the W3C compositing spec (SetLum and ClipColor),
 * so the zones colour the map without lightening or darkening it.
 */
const heatGlsl = `
  vec3 heatColor(float lat, float sunLat) {
    float absLat = abs(lat);
    float fromSun = abs(lat - sunLat);
${HEAT_BANDS.map((band, i) => {
  const from = glslFloat(band.from);
  const span = glslFloat(band.to - band.from);
  const shade = `mix(${glslColor(band.warm)}, ${glslColor(band.cold)}, clamp((fromSun - ${from}) / ${span}, 0.0, 1.0))`;
  if (i === 0) return `    vec3 color = ${shade};`;
  const blend = `smoothstep(${glslFloat(band.from - HEAT_BLEND_DEG)}, ${glslFloat(band.from + HEAT_BLEND_DEG)}, absLat)`;
  return `    color = mix(color, ${shade}, ${blend});`;
}).join("\n")}
    return color;
  }

  float heatLuminance(vec3 c) {
    return dot(c, vec3(0.3, 0.59, 0.11));
  }

  vec3 withLuminance(vec3 color, float l) {
    vec3 c = color + (l - heatLuminance(color));
    float low = min(min(c.r, c.g), c.b);
    float high = max(max(c.r, c.g), c.b);
    if (low < 0.0) c = l + (c - l) * l / max(l - low, 1e-5);
    if (high > 1.0) c = l + (c - l) * (1.0 - l) / max(high - l, 1e-5);
    return c;
  }
`;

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
  uniform sampler2D uCloudTexture; // data, not colour: the land mask in green, the clouds in blue
  uniform float uCentralMeridian; // radians
  uniform float uOriginLat; // radians
  uniform vec3 uSunDirection; // unit vector, Earth's centre to the sun
  uniform float uNightBrightness; // how much of the day texture still shows at night
  uniform float uCityLights; // strength of the city lights
  uniform float uTwilight; // half the twilight band's width, as a sine of the sun's height
  uniform float uAtmosphere; // how visible the haze on the edge is (atmosphereFade)
  uniform float uMapBrightness; // a factor on the day texture, 1 as it is
  uniform float uOceanBrightness; // a factor on the sea only, 1 as it is
  uniform float uClouds; // how visible the clouds are, 0–1 (lib/map/clouds.ts)
  uniform float uNightClouds; // how much of the clouds is left on the night side
  uniform float uHeat; // how visible the heatmap is, 0–1 (lib/map/heatmap.ts)
  uniform float uNightHeat; // how much of the heatmap is left on the night side
  varying vec2 vFrame;
  varying vec3 vPosition;
  varying vec3 vNormal;
  const float PI = 3.141592653589793;

  ${geoGlsl}
  ${atmosphereGlsl}
  ${heatGlsl}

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

    // The land mask and the clouds share one texture, read only when either is needed.
    vec2 surface = vec2(1.0, 0.0); // (land, cloud)
    if (uOceanBrightness < 1.0 || uClouds > 0.0) {
      surface = textureGrad(uCloudTexture, vec2(u, v), gradX, gradY).gb;
    }

    // The sea dimmed, before the clouds, so they stay white over it. The mask's soft
    // edge keeps the coasts from turning jagged.
    float land = smoothstep(${glslFloat(LAND_MASK_EDGE[0])}, ${glslFloat(LAND_MASK_EDGE[1])}, surface.x);
    day *= mix(uOceanBrightness, 1.0, land);

    // Clouds whiten the ground: the thin haze left out, the rest partly see-through, and
    // thinner on the night side. They also hide part of the city lights under them
    // (lib/map/clouds.ts). Skipped while they're switched off.
    if (uClouds > 0.0) {
      float cloud = surface.y;
      float thickness = smoothstep(${glslFloat(CLOUD_THRESHOLD)}, 1.0, cloud) * uClouds;
      float cover = thickness * ${glslFloat(CLOUD_OPACITY)} * mix(uNightClouds, 1.0, daylight);
      day = mix(day, vec3(1.0), cover);
      lights *= 1.0 - thickness * ${glslFloat(CLOUD_LIGHTS_HIDDEN)};
    }

    // Dimmed, keeping its colours (lib/overlay/settings.ts). 1 leaves it as it is.
    day *= uMapBrightness;

    // At night the countries stay visible, just dimmer, with the city lights on top.
    vec3 night = day * uNightBrightness + lights * uCityLights;
    vec3 color = mix(night, day, daylight);

    // The climate zones take over the hue by real latitude and keep the brightness,
    // thinner on the night side (lib/map/heatmap.ts). The sun's latitude is the season: its
    // direction's northward part. Skipped while they're switched off.
    if (uHeat > 0.0) {
      float heat = ${glslFloat(HEAT_OPACITY)} * uHeat * mix(uNightHeat, 1.0, daylight);
      float sunLat = degrees(asin(clamp(uSunDirection.y, -1.0, 1.0)));
      float l = clamp(heatLuminance(color), 0.0, 1.0);
      vec3 zone = withLuminance(heatColor(degrees(real.x), sunLat), l);
      // The map's own colour is greyed out by as much first: red mixed straight into
      // the blue sea would come out purple.
      color = mix(mix(color, vec3(l), heat), zone, heat);
    }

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
