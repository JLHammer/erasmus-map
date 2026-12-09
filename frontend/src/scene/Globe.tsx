/*
 * Globe: the Earth's surface, one mesh the globe shader bends between the globe and
 * the flat map (uMorph), with the day and night textures blended by the sun, and the
 * clouds and the heatmap painted onto it (lib/map/clouds.ts, lib/map/heatmap.ts).
 */

import { useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { RepeatWrapping, SRGBColorSpace, Vector3, type Texture } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { atmosphereFade } from "../lib/map/atmosphere";
import { cloudStrength, NIGHT_CLOUDS } from "../lib/map/clouds";
import { GLOBE_RADIUS } from "../lib/map/geo";
import { NIGHT_HEAT } from "../lib/map/heatmap";
import { skyDate } from "../lib/sky/skyTime";
import { sunDirection } from "../lib/sky/sun";
import type { ShaderMaterialWith } from "../types/shaders";
import { writeFrameUniforms } from "./shaders/geo";
import { globeFragmentShader, globeVertexShader } from "./shaders/globe";

/*
 * The textures are from Solar System Scope (https://www.solarsystemscope.com/textures/),
 * based on NASA data, CC BY 4.0. The cloud texture is theirs too, scaled down and merged
 * by the three.js examples (examples/textures/planets in mrdoob/three.js). Credited in
 * the credits panel (creditItems in strings.ts) and the README.
 */
const DAY_TEXTURE_URL = "/textures/earth_day.jpg";
const NIGHT_TEXTURE_URL = "/textures/earth_night.jpg";
/**
 * Height, a land mask and clouds in its red, green and blue channels. The land mask (the
 * surface's roughness, 1 on land and 0 on water) and the clouds are used.
 */
const CLOUD_TEXTURE_URL = "/textures/earth_bump_roughness_clouds.jpg";

/*
 * The day/night look. Adjust freely: the night side follows the real time of day,
 * so on a public screen it must stay readable.
 */
/** How much of the day texture still shows on the night side (0 = black, 1 = no night). */
const NIGHT_BRIGHTNESS = 0.2;
/** How strongly the city lights glow on the night side. */
const CITY_LIGHTS = 1.2;
/**
 * Half the twilight band's width, as the sine of the sun's angle below or above the
 * horizon: 0.1 is about 6°, so the band spans roughly 12°, close to real dusk.
 */
const TWILIGHT = 0.1;

// Starts the downloads when this file is imported, before the Globe first renders.
useTexture.preload([DAY_TEXTURE_URL, NIGHT_TEXTURE_URL, CLOUD_TEXTURE_URL]);

const setUpTexture = (t: Texture) => {
  t.anisotropy = 8;
  // Repeats sideways, so the shader can sample it past the edges (see shaders/globe.ts).
  t.wrapS = RepeatWrapping;
};

const setUpColourTexture = (t: Texture) => {
  t.colorSpace = SRGBColorSpace;
  setUpTexture(t);
};

// Out here, not inline: useTexture runs it again whenever it gets a new function, so
// an inline one would redo the set-up on every render (e.g. while a slider moves).
const setUpColourTextures = (ts: Texture[]) => ts.forEach(setUpColourTexture);

export function Globe() {
  const [dayTexture, nightTexture] = useTexture(
    [DAY_TEXTURE_URL, NIGHT_TEXTURE_URL],
    setUpColourTextures,
  );
  // It holds numbers, not colours, so it keeps no colour space and the shader reads its
  // values as they are. The preload above has already started its download.
  const cloudTexture = useTexture(CLOUD_TEXTURE_URL, setUpTexture);
  // The dock's switch (lib/overlay/settings.ts). Before this component's useFrame, so it reads
  // this frame's fade.
  const showClouds = useSettingsStore((s) => s.clouds);
  const cloudFade = useFade(showClouds);
  const showHeatmap = useSettingsStore((s) => s.heatmap);
  const heatFade = useFade(showHeatmap);
  // The settings panel's sliders (lib/overlay/settings.ts).
  const mapBrightness = useSettingsStore((s) => s.mapBrightness);
  const oceanBrightness = useSettingsStore((s) => s.oceanBrightness);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({
      uDayTexture: { value: dayTexture },
      uNightTexture: { value: nightTexture },
      uCloudTexture: { value: cloudTexture },
      uMorph: { value: 0 },
      uCentralMeridian: { value: 0 },
      uOriginLat: { value: 0 },
      uRadius: { value: GLOBE_RADIUS },
      uSunDirection: { value: new Vector3() },
      uNightBrightness: { value: NIGHT_BRIGHTNESS },
      uCityLights: { value: CITY_LIGHTS },
      uTwilight: { value: TWILIGHT },
      uAtmosphere: { value: 1 },
      uMapBrightness: { value: 1 },
      uOceanBrightness: { value: 1 },
      uClouds: { value: 0 },
      uNightClouds: { value: NIGHT_CLOUDS },
      uHeat: { value: 0 },
      uNightHeat: { value: NIGHT_HEAT },
    }),
    [dayTexture, nightTexture, cloudTexture],
  );
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  useFrame(() => {
    const mat = materialRef.current;
    if (!mat) return;
    const s = useMapStore.getState();
    const morph = writeFrameUniforms(mat.uniforms, s);
    mat.uniforms.uAtmosphere.value = atmosphereFade(morph);
    mat.uniforms.uClouds.value = cloudFade.current * cloudStrength(morph, s.altitude);
    mat.uniforms.uHeat.value = heatFade.current;
    // The sun at the sky's time (lib/sky/skyTime.ts): the real time unless the sky
    // calendar picked another, so day and night move by themselves. A few lines
    // of trigonometry, cheap enough to do every frame.
    sunDirection(skyDate(s.skyTimeOffsetMs), mat.uniforms.uSunDirection.value);
    mat.uniforms.uMapBrightness.value = mapBrightness;
    mat.uniforms.uOceanBrightness.value = oceanBrightness;
  });

  return (
    // three sizes the culling bounds from the 1×1 plane, which would hide the globe when zoomed in
    <mesh frustumCulled={false}>
      <planeGeometry args={[1, 1, 256, 128]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={globeVertexShader}
        fragmentShader={globeFragmentShader}
      />
    </mesh>
  );
}
