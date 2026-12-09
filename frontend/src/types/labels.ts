/*
 * labels.ts: types for the names on the map: countries and cities (lib/markers/labels.ts,
 * lib/markers/labelTexture.ts, scene/Labels.tsx) and the debug overlay's line names
 * (lib/map/lineLabels.ts).
 */

import type { CanvasTexture } from "three";

/** A label's texture and its size on screen in CSS pixels. */
export interface LabelImage {
  texture: CanvasTexture;
  width: number;
  height: number;
}

/** Which side of its line a name in the debug overlay sits on. */
export type LabelSide = "left" | "right";
