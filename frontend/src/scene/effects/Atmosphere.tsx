/*
 * Atmosphere: the glow around the globe's edge, lit by the sun (blue on
 * the day side, orange at dusk, faint at night). 3D only.
 * The haze on the globe's own edge is in the globe's shader;
 * both take their look from lib/map/atmosphere.ts.
 */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BackSide, Vector3, type Mesh } from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { ATMOSPHERE_RADIUS, atmosphereFade } from "../../lib/map/atmosphere";
import { easedMorph } from "../../lib/map/morph";
import { noRaycast } from "../../lib/map/noRaycast";
import { skyDate } from "../../lib/sky/skyTime";
import { sunDirectionInFrame } from "../../lib/sky/sun";
import type { ShaderMaterialWith } from "../../types/shaders";
import { haloFragmentShader, haloVertexShader } from "../shaders/atmosphere";

export function Atmosphere() {
  const meshRef = useRef<Mesh>(null);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({ uSunDirection: { value: new Vector3() }, uFade: { value: 1 } }),
    [],
  );
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  /*
   * Update the sun's direction and the fade on every frame.
   * The sun moves, and the fade changes as the globe unfolds into a flat map.
   */
  useFrame(() => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const s = useMapStore.getState();
    const fade = atmosphereFade(easedMorph(s));
    // Not drawn at all on the flat map.
    mesh.visible = fade > 0;
    mat.uniforms.uFade.value = fade;
    sunDirectionInFrame(skyDate(s.skyTimeOffsetMs), s, mat.uniforms.uSunDirection.value);
  });

  return (
    <mesh ref={meshRef} raycast={noRaycast}>
      <sphereGeometry args={[ATMOSPHERE_RADIUS, 96, 48]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={haloVertexShader}
        fragmentShader={haloFragmentShader}
        side={BackSide}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
