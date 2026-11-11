/*
 * map.ts: types for the map's view and camera.
 *
 * The functions working with them live in lib/controls.ts, lib/morph.ts and
 * lib/viewSwitch.ts, and the state itself in hooks/store/mapStore.ts.
 */

import type { LatLng } from "./geo";

export type MapView = "globe" | "flat";

/** A screen-space vector, e.g. a flick velocity in px/s. */
export interface Vec2 {
  x: number;
  y: number;
}

/** A camera position in map terms: the point at the screen centre and the altitude above it. */
export interface CameraSpot {
  center: LatLng;
  altitude: number;
}

/** The camera part of the map store. Written every frame, see hooks/store/mapStore.ts. */
export interface CameraState {
  /** The point at the centre of the screen. */
  center: LatLng;
  /** Distance from the centre point to the camera, in world units (see lib/zoom.ts). */
  altitude: number;
  /** Linear transition progress, 0 = globe, 1 = flat. Use easedMorph for drawing. */
  morphProgress: number;
  /** Flick velocity in px/s. Zero when not gliding. */
  flickVelocity: Vec2;
  /**
   * Where the camera flies back to once a view switch has unfolded (see lib/viewSwitch.ts).
   * null when no switch is running.
   */
  returnTo: CameraSpot | null;
}

/** Where a view-switch flight is heading: the overview over FRONT, or the spot to return to. */
export type Goal = "overview" | CameraSpot;

/** One camera flight during a view switch. */
export interface Flight {
  goal: Goal;
  from: CameraSpot;
  /** The goal as a concrete spot, within the limits of the view it ends in. */
  to: CameraSpot;
  elapsed: number;
  duration: number;
}

/** What stepViewSwitch reads from the store each frame. */
export interface SwitchState extends CameraSpot {
  view: MapView;
  morphProgress: number;
  returnTo: CameraSpot | null;
}

/** What stepViewSwitch returns for one frame. */
export interface SwitchStep extends CameraSpot {
  morphProgress: number;
  returnTo: CameraSpot | null;
  /** The flight to pass into the next frame. */
  flight: Flight | null;
}
