/*
 * BackgroundTap: a tap that hits no pin collapses the expanded location and closes
 * the activity panel and the information, settings, accessibility, credits and debug
 * panels (lib/overlay/sceneTap.ts).
 * A tap that closes one of those doesn't stop the idle spin (useTouchTracking).
 *
 * It replaces the Canvas's onPointerMissed, which only fires when the pointer moved
 * at most 2 px (hard-coded in R3F). Pins accept taps that move up to TAP_SLOP_PX,
 * so a slightly wobbly finger could expand a pin but never collapse one.
 *
 * Instead this is an invisible object that every ray hits, behind everything else.
 * R3F hands a click to the nearest object first, and a pin that takes the tap calls
 * stopPropagation(), which also keeps it from objects farther away. So this only
 * receives taps that missed every pin, and it applies the same tap test as Pin.
 *
 * (The globe mesh can't take this job: it is a flat 1×1 plane that only the shader
 * bends into shape, and three raycasts the plane, not what's drawn.)
 */

import type { ThreeEvent } from "@react-three/fiber";
import { Vector3, type Intersection, type Object3D, type Raycaster } from "three";

import { useMapStore } from "../hooks/store/mapStore";
import { TAP_SLOP_PX } from "../lib/camera/controls";
import { closeSceneTapPanels } from "../lib/overlay/sceneTap";

/** Farther than anything in the scene (the camera's far plane is 100). */
const BEHIND_EVERYTHING = 1e6;

/** Reports a hit on every ray, behind everything else. */
function hitBehindEverything(this: Object3D, raycaster: Raycaster, intersects: Intersection[]) {
  intersects.push({
    object: this,
    distance: BEHIND_EVERYTHING,
    point: raycaster.ray.at(BEHIND_EVERYTHING, new Vector3()),
  });
}

function handleClick(event: ThreeEvent<MouseEvent>) {
  // delta: how far the pointer moved between down and up, in pixels. A drag isn't a tap.
  if (event.delta > TAP_SLOP_PX) return;
  const s = useMapStore.getState();
  s.expandLocation(null);
  s.closePanels();
  closeSceneTapPanels();
}

export function BackgroundTap() {
  // A group draws nothing, so only its raycast matters.
  return <group raycast={hitBehindEverything} onClick={handleClick} />;
}
