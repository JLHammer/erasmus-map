/*
 * Moon: the moon behind the globe, where it really is and in its real phase (see
 * lib/sky/celestial.ts). 3D only: it fades out with the stars as the globe unfolds. The
 * dock's moon switch fades it out (the `moon` setting, see useSkyFade).
 */

import { useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { MathUtils, SRGBColorSpace, Vector3, type Mesh, type Texture } from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSkyFade } from "../../hooks/useSkyFade";
import { noRaycast } from "../../lib/map/noRaycast";
import { RENDER_ORDER } from "../../lib/map/renderOrder";
import { DISC_SIZE, moonVisibility } from "../../lib/sky/celestial";
import { moonDirectionInFrame, moonNorthInFrame } from "../../lib/sky/moon";
import { skyDate } from "../../lib/sky/skyTime";
import { sunDirectionInFrame } from "../../lib/sky/sun";
import type { ShaderMaterialWith } from "../../types/shaders";
import { celestialVertexShader } from "../shaders/celestial";
import { moonFragmentShader } from "../shaders/moon";

/**
 * From Solar System Scope (https://www.solarsystemscope.com/textures/), based on NASA
 * data, CC BY 4.0, scaled down to 1024 × 512. Credited in the credits panel and the README.
 */
const MOON_TEXTURE_URL = "/textures/moon.jpg";

// Starts the download when this file is imported, before the Moon first renders.
useTexture.preload(MOON_TEXTURE_URL);

const setUpTexture = (t: Texture) => {
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
};

export function Moon() {
  const meshRef = useRef<Mesh>(null);
  const texture = useTexture(MOON_TEXTURE_URL, setUpTexture);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({
      uTexture: { value: texture },
      uDirection: { value: new Vector3() },
      uSunDirection: { value: new Vector3() },
      uNorth: { value: new Vector3() },
      uSize: { value: DISC_SIZE },
      uFade: { value: 1 },
    }),
    [texture],
  );
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  const skyFade = useSkyFade("moon");

  useFrame(() => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const s = useMapStore.getState();
    const fade = skyFade();
    mesh.visible = fade > 0;
    if (!mesh.visible) return;

    const now = skyDate(s.skyTimeOffsetMs);
    const { uDirection, uSunDirection, uNorth, uFade } = mat.uniforms;
    moonDirectionInFrame(now, s, uDirection.value);
    sunDirectionInFrame(now, s, uSunDirection.value);
    moonNorthInFrame(now, s, uNorth.value);
    const elongation = uDirection.value.angleTo(uSunDirection.value) * MathUtils.RAD2DEG;
    uFade.value = fade * moonVisibility(elongation);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <mesh ref={meshRef} frustumCulled={false} raycast={noRaycast} renderOrder={RENDER_ORDER.moon}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={celestialVertexShader}
        fragmentShader={moonFragmentShader}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
