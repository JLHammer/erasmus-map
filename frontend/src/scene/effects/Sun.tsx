/*
 * Sun: the sun behind the globe, where it really is, so it lines up with the night
 * side (see lib/sky/celestial.ts). 3D only: it fades out with the stars as the globe
 * unfolds. The dock's sun switch fades it out (the `sun` setting, see useSkyFade),
 * which doesn't change day and night on the map.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Vector3, type Mesh } from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSkyFade } from "../../hooks/useSkyFade";
import { noRaycast } from "../../lib/map/noRaycast";
import { RENDER_ORDER } from "../../lib/map/renderOrder";
import { DISC_SIZE, SUN_GLOW_RADII } from "../../lib/sky/celestial";
import { skyDate } from "../../lib/sky/skyTime";
import { sunDirectionInFrame } from "../../lib/sky/sun";
import type { ShaderMaterialWith } from "../../types/shaders";
import { celestialVertexShader } from "../shaders/celestial";
import { sunFragmentShader } from "../shaders/sun";

const SIZE = DISC_SIZE * SUN_GLOW_RADII;

export function Sun() {
  const meshRef = useRef<Mesh>(null);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({ uDirection: { value: new Vector3() }, uSize: { value: SIZE }, uFade: { value: 1 } }),
    [],
  );
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  const skyFade = useSkyFade("sun");

  useFrame(() => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const s = useMapStore.getState();
    const fade = skyFade();
    mesh.visible = fade > 0;
    if (!mesh.visible) return;
    mat.uniforms.uFade.value = fade;
    sunDirectionInFrame(skyDate(s.skyTimeOffsetMs), s, mat.uniforms.uDirection.value);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <mesh ref={meshRef} frustumCulled={false} raycast={noRaycast} renderOrder={RENDER_ORDER.sun}>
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
