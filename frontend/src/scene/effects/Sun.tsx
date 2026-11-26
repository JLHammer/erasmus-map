/*
 * Sun: the sun behind the globe, where it really is, so it lines up with the night
 * side (see lib/celestial.ts). 3D only: it fades out with the stars as the globe
 * unfolds. The dock's sun switch fades it out (the `sun` setting, see useFade),
 * which doesn't change day and night on the map.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Vector3, type Mesh, type ShaderMaterial } from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSettingsStore } from "../../hooks/store/settingsStore";
import { useFade } from "../../hooks/useFade";
import { atmosphereFade } from "../../lib/atmosphere";
import { DISC_SIZE, SKY_RENDER_ORDER, SUN_GLOW_RADII } from "../../lib/celestial";
import { easedMorph } from "../../lib/morph";
import { sunDirectionInFrame } from "../../lib/sun";
import { celestialVertexShader } from "../shaders/celestial";
import { sunFragmentShader } from "../shaders/sun";

const SIZE = DISC_SIZE * SUN_GLOW_RADII;

// Never hit by taps.
const noRaycast = () => null;

export function Sun() {
  const meshRef = useRef<Mesh>(null);
  const materialRef = useRef<ShaderMaterial>(null);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({ uDirection: { value: new Vector3() }, uSize: { value: SIZE }, uFade: { value: 1 } }),
    [],
  );

  const switchFade = useFade(useSettingsStore((s) => s.sun));

  useFrame(() => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const s = useMapStore.getState();
    const fade = atmosphereFade(easedMorph(s)) * switchFade.current;
    mesh.visible = fade > 0;
    if (!mesh.visible) return;
    mat.uniforms.uFade.value = fade;
    sunDirectionInFrame(new Date(), s, mat.uniforms.uDirection.value);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <mesh
      ref={meshRef}
      frustumCulled={false}
      raycast={noRaycast}
      renderOrder={SKY_RENDER_ORDER.sun}
    >
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={celestialVertexShader}
        fragmentShader={sunFragmentShader}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
