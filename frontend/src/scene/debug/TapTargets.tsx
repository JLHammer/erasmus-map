/*
 * TapTargets: the debug overlay that shows where a tap hits a pin or cluster. Each
 * marker's invisible hit area (MapMarker) is drawn as a see-through disc with its
 * outline, on top of everything. The discs add up where they overlap, so a darker patch
 * is where two markers compete for the same tap (the nearest one takes it).
 *
 * Only the hit areas that can be tapped right now are drawn: a marker faded out at the
 * horizon, or switched off in the dock, has none.
 *
 * It finds the hit areas in the scene by their name (TAP_TARGET_NAME in lib/camera/controls.ts)
 * every frame, and draws each one with the hit area's own geometry and placement, so it
 * shows exactly what the raycaster tests a tap against.
 *
 * Mounted by DebugScene, only while debug mode and its switch in the debug panel are on.
 * Its colour is theme.colors.debug.tapTarget, and the panel shows a legend for it.
 */

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  type BufferGeometry,
  type Group,
  type Object3D,
} from "three";

import { TAP_TARGET_NAME } from "../../lib/camera/controls";
import { TAP_TARGET_FILL_OPACITY } from "../../lib/debugOverlays";
import { noRaycast } from "../../lib/map/noRaycast";
import { RENDER_ORDER } from "../../lib/map/renderOrder";
import { theme } from "../../styles/theme";

/** What's drawn for one hit area. */
interface Drawn {
  fill: Mesh;
  outline: LineSegments;
}

/** Places an object exactly where the hit area is, in world space. */
function copyPlacement(object: Object3D, target: Object3D) {
  object.matrix.copy(target.matrixWorld);
  object.matrixWorldNeedsUpdate = true;
}

export function TapTargets() {
  const groupRef = useRef<Group>(null);
  const [materials] = useState(() => {
    const color = theme.colors.debug.tapTarget;
    const shared = { color, transparent: true, depthTest: false, depthWrite: false };
    return {
      fill: new MeshBasicMaterial({ ...shared, opacity: TAP_TARGET_FILL_OPACITY }),
      outline: new LineBasicMaterial(shared),
    };
  });
  // The outline of each hit area's geometry. Pins share one geometry, clusters one per size.
  const [outlines] = useState(() => new Map<BufferGeometry, EdgesGeometry>());
  const drawn = useRef<Drawn[]>([]);
  const targets = useRef<Mesh[]>([]);

  // The hit geometries belong to the markers, so only what this made is disposed.
  useEffect(
    () => () => {
      materials.fill.dispose();
      materials.outline.dispose();
      for (const outline of outlines.values()) outline.dispose();
      outlines.clear();
    },
    [materials, outlines],
  );

  useFrame(({ scene }) => {
    const group = groupRef.current;
    if (!group) return;

    const found = targets.current;
    found.length = 0;
    scene.traverse((object) => {
      // MapMarker switches the raycast off while its marker can't be tapped.
      if (object.name === TAP_TARGET_NAME && object instanceof Mesh && object.raycast !== noRaycast)
        found.push(object);
    });

    while (drawn.current.length < found.length) {
      const fill = new Mesh(undefined, materials.fill);
      const outline = new LineSegments(undefined, materials.outline);
      fill.renderOrder = RENDER_ORDER.debugTapTargets;
      outline.renderOrder = RENDER_ORDER.debugTapTargets + 1;
      for (const object of [fill, outline]) {
        // Placed by hand every frame (copyPlacement), at the hit area's own world matrix.
        object.matrixAutoUpdate = false;
        object.frustumCulled = false;
        group.add(object);
      }
      drawn.current.push({ fill, outline });
    }

    drawn.current.forEach(({ fill, outline }, i) => {
      const target = found[i];
      fill.visible = outline.visible = target !== undefined;
      if (!target) return;
      // MapMarker placed it this frame; its world matrix follows at the next render.
      target.updateWorldMatrix(true, false);
      let edges = outlines.get(target.geometry);
      if (!edges) {
        edges = new EdgesGeometry(target.geometry);
        outlines.set(target.geometry, edges);
      }
      fill.geometry = target.geometry;
      outline.geometry = edges;
      copyPlacement(fill, target);
      copyPlacement(outline, target);
    });
  });

  // At the scene's root, so the objects in it are placed in world space.
  return <group ref={groupRef} />;
}
