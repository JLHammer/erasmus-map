/*
 * MapMarker: a marker standing upright at a place on the map, such as a location's
 * pin or a cluster. Pin and ClusterMarker decide what it looks like; this does what
 * they have in common.
 *
 * Every frame it goes to its lat/lng for the current morph and central meridian, so
 * it follows the globe as it unfolds, and turns to face the camera (a billboard), so
 * it stands upright on screen instead of lying flat and squashing towards the
 * horizon. It scales with the altitude, so it keeps the same size on screen at every
 * zoom. When it first appears (on load, or when a cluster splits or merges) it grows
 * in over a moment; with the `reduceMotion` setting on it only fades in.
 *
 * As the globe turns it towards the horizon it fades out, and fades back in as it
 * turns towards the camera again, instead of popping. (Nearly) faded markers can't be
 * tapped. The dock's pin switch fades them out too (see Pins), and they grow in again
 * when it's switched back on.
 *
 * Markers draw on top of the map, without the depth test. Standing upright, the top
 * of a marker on the near side would otherwise dip behind the curve of the globe in
 * front of it. Markers on the far side are hidden by the horizon fade instead.
 */

import { useEffect, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  type BufferGeometry,
  type Group,
  type Texture,
} from "three";

import { useMapStore, type MapState } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useFade } from "../hooks/useFade";
import { TAP_SLOP_PX } from "../lib/controls";
import { horizonOpacity, MIN_TAPPABLE_OPACITY, placeOnSurface, toFrame } from "../lib/geo";
import { easedMorph, easeOutCubic } from "../lib/morph";
import { unitsPerPixel } from "../lib/zoom";

/** Seconds a new marker takes to grow in. */
const APPEAR_SECONDS = 0.25;
/** A new marker starts at this fraction of its size. */
const APPEAR_FROM_SCALE = 0.5;

/** The hit area is never drawn, so its material doesn't matter. */
const hitMaterial = new MeshBasicMaterial();

/** Makes a mesh invisible to the raycaster, so it never receives pointer events. */
const NO_RAYCAST = () => {};

/** What a marker looks like this frame. */
export interface MarkerLook {
  texture: Texture;
  /** Extra size, e.g. for the expanded location's pin. 1 is normal. */
  scale: number;
}

interface MapMarkerProps {
  lat: number;
  lng: number;
  /** In CSS pixels, with the point that marks the place at the origin. */
  geometry: BufferGeometry;
  /** Invisible, but tappable. Bigger than the marker, so a finger doesn't have to hit it exactly. */
  hitGeometry: BufferGeometry;
  /** The texture it starts with. */
  texture: Texture;
  /** Called every frame, for a marker whose look changes (e.g. when expanded). */
  look?: (s: MapState) => MarkerLook;
  /** Drawn after anything with a lower value: the map, then pins, then clusters (bigger ones last). */
  renderOrder: number;
  onTap: () => void;
}

export function MapMarker({
  lat,
  lng,
  geometry,
  hitGeometry,
  texture,
  look,
  renderOrder,
  onTap,
}: MapMarkerProps) {
  const groupRef = useRef<Group>(null);
  const hitRef = useRef<Mesh>(null);
  // useFrame changes the material through this ref, not through `material`.
  const markerRef = useRef<Mesh<BufferGeometry, MeshBasicMaterial>>(null);
  const appearedAt = useRef<number | null>(null);

  // Its own material, for its own opacity. Always transparent, so fading never
  // changes the shader program. Textures are shared, so they aren't disposed.
  // Created once: later textures are swapped in by useFrame.
  const [material] = useState(
    () =>
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        premultipliedAlpha: true,
        depthTest: false,
        depthWrite: false,
      }),
  );
  // R3F only disposes objects declared in JSX, not ones passed in as props.
  useEffect(() => () => material.dispose(), [material]);

  const shown = useSettingsStore((s) => s.pins);
  const fade = useFade(shown);

  useFrame(({ camera, size, clock }) => {
    const group = groupRef.current;
    const hit = hitRef.current;
    const markerMaterial = markerRef.current?.material;
    if (!group || !hit || !markerMaterial) return;
    if (fade.current === 0) {
      group.visible = false;
      hit.raycast = NO_RAYCAST;
      // So it grows in again when the pins are switched back on.
      appearedAt.current = null;
      return;
    }
    const s = useMapStore.getState();
    const morph = easedMorph(s);
    const current = look?.(s) ?? { texture, scale: 1 };

    appearedAt.current ??= clock.elapsedTime;
    const appear = Math.min(1, (clock.elapsedTime - appearedAt.current) / APPEAR_SECONDS);
    const { reduceMotion } = useSettingsStore.getState();
    const grow = reduceMotion ? 1 : MathUtils.lerp(APPEAR_FROM_SCALE, 1, easeOutCubic(appear));

    // The scene is laid out in the projection frame (see toFrame).
    const at = toFrame(lat, lng, s);
    placeOnSurface(group, at.lat, at.lng, morph);
    // Face the camera: the scene's camera keeps "up" on screen, so the marker stands upright.
    group.quaternion.copy(camera.quaternion);
    group.scale.setScalar(unitsPerPixel(s.altitude, size.height) * current.scale * grow);
    // Same shader either way, so swapping the texture needs no recompile.
    markerMaterial.map = current.texture;

    // The smaller of the two, so growing in and fading in together aren't slower than either.
    const opacity =
      horizonOpacity(at.lat, at.lng, morph, camera.position) * Math.min(appear, fade.current);
    markerMaterial.opacity = opacity;
    group.visible = opacity > 0;

    // The raycaster ignores `visible`, and the globe doesn't block taps, so without
    // this a tap on the globe could pick a faded marker near or behind the horizon.
    hit.raycast = shown && opacity >= MIN_TAPPABLE_OPACITY ? Mesh.prototype.raycast : NO_RAYCAST;
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    // delta is how far the pointer moved between down and up, in pixels.
    // A drag that happens to end on a marker isn't a tap.
    if (event.delta > TAP_SLOP_PX) return;
    // The nearest marker takes the tap: markers behind it and BackgroundTap don't get it.
    event.stopPropagation();
    onTap();
  };

  return (
    <group ref={groupRef} onClick={handleClick}>
      <mesh
        ref={markerRef}
        geometry={geometry}
        material={material}
        renderOrder={renderOrder}
        raycast={NO_RAYCAST}
      />
      {/* Never drawn, but still raycast: the raycaster ignores `visible`. */}
      <mesh ref={hitRef} geometry={hitGeometry} material={hitMaterial} visible={false} />
    </group>
  );
}
