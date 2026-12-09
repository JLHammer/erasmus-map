/*
 * NameBoxes: the debug overlay that shows how the names on the map were placed this
 * frame (see lib/markers/labels.ts), as outlined boxes on top of everything:
 * - Amber: the space kept free for each open panel and each control over the map,
 *   before any name is placed.
 * - White: the space kept free for each pin and cluster, the same way.
 * - Green: a name that got its place.
 * - Red: a name on screen that had no room, because it would touch a box placed before
 *   it, and so fades out.
 * Names placed earlier win, so a red box shows which other box pushed it out.
 * Names that aren't due at this zoom, or are off screen or over the horizon, aren't
 * tried at all, and get no box.
 *
 * The names (scene/Labels.tsx) list their boxes every frame in window.__nameBoxes, which
 * this sets up while it's mounted. The boxes are in CSS pixels on the canvas, so they're
 * drawn on a plane facing the camera, like the map seams' names.
 *
 * Mounted by DebugScene, only while debug mode and its switch in the debug panel are on.
 * Its colours are theme.colors.debug, and the panel shows a legend for them.
 */

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  LineBasicMaterial,
  type Group,
  type LineSegments,
} from "three";

import { useMapStore } from "../../hooks/store/mapStore";
import { unitsPerPixel } from "../../lib/camera/zoom";
import { RENDER_ORDER } from "../../lib/map/renderOrder";
import { viewShiftOf } from "../../lib/overlay/newsDrawer";
import { theme } from "../../styles/theme";
import type { NameBox } from "../../types/debug";

/** The most boxes drawn: far more than ever fit on the screen. */
const MAX_BOXES = 2048;
/** Four edges of two points each. */
const POINTS_PER_BOX = 8;

const colors = theme.colors.debug;
const KIND_COLORS: Record<NameBox["kind"], Color> = {
  ui: new Color(colors.nameUi),
  marker: new Color(colors.nameMarker),
  placed: new Color(colors.namePlaced),
  leftOut: new Color(colors.nameLeftOut),
};

export function NameBoxes() {
  const groupRef = useRef<Group>(null);
  // useFrame fills the geometry through this ref, not through `geometry`.
  const linesRef = useRef<LineSegments<BufferGeometry, LineBasicMaterial>>(null);
  const [{ geometry, material }] = useState(() => {
    const geometry = new BufferGeometry();
    for (const name of ["position", "color"]) {
      const attribute = new BufferAttribute(new Float32Array(MAX_BOXES * POINTS_PER_BOX * 3), 3);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    geometry.setDrawRange(0, 0);
    const material = new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    return { geometry, material };
  });

  // Asks the names for their boxes while this is mounted.
  useEffect(() => {
    window.__nameBoxes = [];
    return () => {
      delete window.__nameBoxes;
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera, size }) => {
    const group = groupRef.current;
    const lines = linesRef.current;
    if (!group || !lines) return;
    const { geometry: drawn } = lines;
    const boxes = window.__nameBoxes ?? [];
    const s = useMapStore.getState();

    // On the plane through the middle of the picture (shifted with the news drawer:
    // lib/overlay/newsDrawer.ts), where a pixel is `scale` units, facing the camera.
    const scale = unitsPerPixel(s.altitude, size.height);
    group.position
      .set(-viewShiftOf(camera) * scale, 0, -s.altitude)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    group.quaternion.copy(camera.quaternion);
    group.scale.setScalar(scale);

    const positions = drawn.attributes.position as BufferAttribute;
    const vertexColors = drawn.attributes.color as BufferAttribute;
    let point = 0;
    const add = (x: number, y: number, color: Color) => {
      // Canvas pixels, from the top-left corner, to the plane's units from its middle (y up).
      positions.setXYZ(point, x - size.width / 2, size.height / 2 - y, 0);
      vertexColors.setXYZ(point, color.r, color.g, color.b);
      point++;
    };
    for (const { kind, box } of boxes.slice(0, MAX_BOXES)) {
      const color = KIND_COLORS[kind];
      const { left, top, right, bottom } = box;
      // The four sides, clockwise from the top-left corner.
      const side = (x0: number, y0: number, x1: number, y1: number) => {
        add(x0, y0, color);
        add(x1, y1, color);
      };
      side(left, top, right, top);
      side(right, top, right, bottom);
      side(right, bottom, left, bottom);
      side(left, bottom, left, top);
    }
    positions.needsUpdate = true;
    vertexColors.needsUpdate = true;
    drawn.setDrawRange(0, point);
  });

  return (
    <group ref={groupRef}>
      <lineSegments
        ref={linesRef}
        geometry={geometry}
        material={material}
        renderOrder={RENDER_ORDER.debugNameBoxes}
        frustumCulled={false}
      />
    </group>
  );
}
