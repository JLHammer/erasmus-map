/*
 * Moon: the moon behind the globe, where it really is and in its real phase (see
 * lib/celestial.ts). 3D only: it fades out with the stars as the globe unfolds. The
 * dock's moon switch fades it out (the `moon` setting, see useFade).
 */

import { useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  MathUtils,
  SRGBColorSpace,
  Vector3,
  type Mesh,
  type ShaderMaterial,
  type Texture,
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSettingsStore } from "../../hooks/store/settingsStore";
import { useFade } from "../../hooks/useFade";
import { atmosphereFade } from "../../lib/atmosphere";
import { DISC_SIZE, moonVisibility, SKY_RENDER_ORDER } from "../../lib/celestial";
import { moonDirectionInFrame, moonNorthInFrame } from "../../lib/moon";
import { easedMorph } from "../../lib/morph";
import { sunDirectionInFrame } from "../../lib/sun";
import { celestialVertexShader } from "../shaders/celestial";
import { moonFragmentShader } from "../shaders/moon";

const MOON_TEXTURE_URL = "/textures/moon.jpg";

// Starts the download when this file is imported, before the Moon first renders.
useTexture.preload(MOON_TEXTURE_URL);

const setUpTexture = (t: Texture) => {
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
};

// Never hit by taps.
const noRaycast = () => null;

export function Moon() {
  const meshRef = useRef<Mesh>(null);
  const materialRef = useRef<ShaderMaterial>(null);
  const texture = useTexture(MOON_TEXTURE_URL, setUpTexture);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({
      uTexture: { value: texture },
      uDirection: { value: new Vector3() },
      uSunDirection: { value: new Vector3() },
      uNorth: { value: new Vector3() },
      uSize: { value: DISC_SIZE },
      uOpacity: { value: 1 },
    }),
    [texture],
  );

  const switchFade = useFade(useSettingsStore((s) => s.moon));

  useFrame(() => {
    const mat = materialRef.current;
    const mesh = meshRef.current;
    if (!mat || !mesh) return;
    const s = useMapStore.getState();
    const fade = atmosphereFade(easedMorph(s)) * switchFade.current;
    mesh.visible = fade > 0;
    if (!mesh.visible) return;

    const now = new Date();
    const { uDirection, uSunDirection, uNorth, uOpacity } = mat.uniforms;
    moonDirectionInFrame(now, s, uDirection.value);
    sunDirectionInFrame(now, s, uSunDirection.value);
    moonNorthInFrame(now, s, uNorth.value);
    const elongation = uDirection.value.angleTo(uSunDirection.value) * MathUtils.RAD2DEG;
    uOpacity.value = fade * moonVisibility(elongation);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <mesh
      ref={meshRef}
      frustumCulled={false}
      raycast={noRaycast}
      renderOrder={SKY_RENDER_ORDER.moon}
    >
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
