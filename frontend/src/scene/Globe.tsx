import { useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MathUtils, RepeatWrapping, SRGBColorSpace, type ShaderMaterial } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { GLOBE_RADIUS } from "../lib/geo";
import { easedMorph } from "../lib/morph";
import { globeFragmentShader, globeVertexShader } from "./shaders/globe";

const DAY_TEXTURE_URL = "/textures/earth_day.jpg";

// Starts the download when this file is imported, before the Globe first renders.
useTexture.preload(DAY_TEXTURE_URL);

export function Globe() {
  const materialRef = useRef<ShaderMaterial>(null);
  const dayTexture = useTexture(DAY_TEXTURE_URL, (t) => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    // Repeats sideways, so the shader can sample it past the edges (see shaders/globe.ts).
    t.wrapS = RepeatWrapping;
  });

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({
      uDayTexture: { value: dayTexture },
      uMorph: { value: 0 },
      uUnfoldLng: { value: 0 },
      uUnfoldLat: { value: 0 },
      uRadius: { value: GLOBE_RADIUS },
    }),
    [dayTexture],
  );

  useFrame(() => {
    const mat = materialRef.current;
    if (!mat) return;
    // CameraRig advances the morph earlier in the frame, so this is the same value the camera used.
    const s = useMapStore.getState();
    mat.uniforms.uMorph.value = easedMorph(s);
    mat.uniforms.uUnfoldLng.value = s.unfoldLng * MathUtils.DEG2RAD;
    mat.uniforms.uUnfoldLat.value = s.unfoldLat * MathUtils.DEG2RAD;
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
