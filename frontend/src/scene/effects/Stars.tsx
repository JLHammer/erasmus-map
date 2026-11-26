/*
 * Stars: the real night sky behind the globe, turning with the real time like the
 * sun does (see lib/stars.ts). 3D only: the stars fade out with the atmosphere as
 * the globe unfolds. The dock's star switch fades them out (the `stars`
 * setting, see useFade); they stay built, so showing them again is cheap.
 */

import { useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  FileLoader,
  Matrix3,
  type Points,
  type ShaderMaterial,
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSettingsStore } from "../../hooks/store/settingsStore";
import { useFade } from "../../hooks/useFade";
import { atmosphereFade } from "../../lib/atmosphere";
import { SKY_RENDER_ORDER } from "../../lib/celestial";
import { easedMorph } from "../../lib/morph";
import { buildStars, skyRotation } from "../../lib/stars";
import { starsFragmentShader, starsVertexShader } from "../shaders/stars";

const STARS_URL = "/sky/stars.json";

// Never hit by taps.
const noRaycast = () => null;

export function Stars() {
  const pointsRef = useRef<Points>(null);
  const materialRef = useRef<ShaderMaterial>(null);

  // FileLoader returns text unless it's given another responseType.
  const text = useLoader(FileLoader, STARS_URL) as string;

  const geometry = useMemo(() => {
    // Our own file, made by scripts/build-stars.mjs, so it isn't validated here.
    const stars = buildStars(JSON.parse(text) as number[]);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(stars.directions, 3));
    g.setAttribute("aColor", new BufferAttribute(stars.colors, 3));
    g.setAttribute("aSize", new BufferAttribute(stars.sizes, 1));
    return g;
  }, [text]);

  // Created once. R3F copies this object, so later updates go through materialRef.
  const uniforms = useMemo(
    () => ({ uSky: { value: new Matrix3() }, uFade: { value: 1 }, uPixelRatio: { value: 1 } }),
    [],
  );

  const switchFade = useFade(useSettingsStore((s) => s.stars));

  useFrame(({ gl }) => {
    const mat = materialRef.current;
    const points = pointsRef.current;
    if (!mat || !points) return;
    const s = useMapStore.getState();
    const fade = atmosphereFade(easedMorph(s)) * switchFade.current;
    points.visible = fade > 0;
    mat.uniforms.uFade.value = fade;
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    skyRotation(new Date(), s, mat.uniforms.uSky.value);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <points
      ref={pointsRef}
      geometry={geometry}
      frustumCulled={false}
      raycast={noRaycast}
      renderOrder={SKY_RENDER_ORDER.stars}
    >
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={starsVertexShader}
        fragmentShader={starsFragmentShader}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </points>
  );
}
