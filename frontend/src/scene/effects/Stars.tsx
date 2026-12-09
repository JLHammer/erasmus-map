/*
 * Stars: the real night sky behind the globe, turning with the real time like the
 * sun does (see lib/sky/stars.ts). 3D only: the stars fade out with the atmosphere as
 * the globe unfolds. The dock's star switch fades them out (the `stars`
 * setting, see useSkyFade); they stay built, so showing them again is cheap.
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
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { useSkyFade } from "../../hooks/useSkyFade";
import { noRaycast } from "../../lib/map/noRaycast";
import { RENDER_ORDER } from "../../lib/map/renderOrder";
import { skyDate } from "../../lib/sky/skyTime";
import { buildStars, skyRotation } from "../../lib/sky/stars";
import type { ShaderMaterialWith } from "../../types/shaders";
import { starsFragmentShader, starsVertexShader } from "../shaders/stars";

const STARS_URL = "/sky/stars.json";

// Starts the download when this file is imported, before the Canvas first renders.
useLoader.preload(FileLoader, STARS_URL);

export function Stars() {
  const pointsRef = useRef<Points>(null);

  // FileLoader returns text unless it's given another responseType.
  const text = useLoader(FileLoader, STARS_URL) as string;

  const geometry = useMemo(() => {
    // Our own file, made by scripts/build-stars.ts, so it isn't validated here.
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
  const materialRef = useRef<ShaderMaterialWith<typeof uniforms>>(null);

  const skyFade = useSkyFade("stars");

  useFrame(({ gl }) => {
    const mat = materialRef.current;
    const points = pointsRef.current;
    if (!mat || !points) return;
    const s = useMapStore.getState();
    const fade = skyFade();
    points.visible = fade > 0;
    mat.uniforms.uFade.value = fade;
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    skyRotation(skyDate(s.skyTimeOffsetMs), s, mat.uniforms.uSky.value);
  });

  return (
    // Drawn at infinity, so the usual culling by position doesn't apply.
    <points
      ref={pointsRef}
      geometry={geometry}
      frustumCulled={false}
      raycast={noRaycast}
      renderOrder={RENDER_ORDER.stars}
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
