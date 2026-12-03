/*
 * Globe: the Earth's surface, one mesh the globe shader bends between the globe and
 * the flat map (uMorph), with the day and night textures blended by the sun.
 */

import { useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { RepeatWrapping, SRGBColorSpace, Vector3, type Texture } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { atmosphereFade } from "../lib/atmosphere";
import { GLOBE_RADIUS } from "../lib/geo";
import { MAP_BRIGHTNESS } from "../lib/mapBrightness";
import { skyDate } from "../lib/skyTime";
import { sunDirection } from "../lib/sun";
import type { ShaderMaterialWith } from "../types/shaders";
import { writeFrameUniforms } from "./shaders/geo";
import { globeFragmentShader, globeVertexShader } from "./shaders/globe";

const DAY_TEXTURE_URL = "/textures/earth_day.jpg";
const NIGHT_TEXTURE_URL = "/textures/earth_night.jpg";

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
useTexture.preload([DAY_TEXTURE_URL, NIGHT_TEXTURE_URL]);

const setUpTexture = (t: Texture) => {
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  // Repeats sideways, so the shader can sample it past the edges (see shaders/globe.ts).
  t.wrapS = RepeatWrapping;
};

export function Globe() {
  const [dayTexture, nightTexture] = useTexture([DAY_TEXTURE_URL, NIGHT_TEXTURE_URL], (ts) =>
    ts.forEach(setUpTexture),
  );

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({
      uDayTexture: { value: dayTexture },
      uNightTexture: { value: nightTexture },
      uMorph: { value: 0 },
      uCentralMeridian: { value: 0 },
      uOriginLat: { value: 0 },
      uRadius: { value: GLOBE_RADIUS },
      uSunDirection: { value: new Vector3() },
      uNightBrightness: { value: NIGHT_BRIGHTNESS },
      uCityLights: { value: CITY_LIGHTS },
      uTwilight: { value: TWILIGHT },
      uAtmosphere: { value: 1 },
      uMapBrightness: { value: MAP_BRIGHTNESS },
    }),
    [dayTexture, nightTexture],
  );
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  useFrame(() => {
    const mat = materialRef.current;
    if (!mat) return;
    const s = useMapStore.getState();
    const morph = writeFrameUniforms(mat.uniforms, s);
    mat.uniforms.uAtmosphere.value = atmosphereFade(morph);
    // The sun at the sky's time (lib/skyTime.ts): the real time unless the sky
    // calendar picked another, so day and night move by themselves. A few lines
    // of trigonometry, cheap enough to do every frame.
    sunDirection(skyDate(s.skyTimeOffsetMs), mat.uniforms.uSunDirection.value);
    // The debug panel's Map brightness slider while its switch is on; the real build
    // has only MAP_BRIGHTNESS.
    mat.uniforms.uMapBrightness.value =
      (__DEBUG_TOOLS__ ? window.__mapBrightness : undefined) ?? MAP_BRIGHTNESS;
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
