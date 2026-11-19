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
  /**
   * The longitude of the point the globe unfolds around: the middle of the flat map, with the seam
   * 180° away. Set by the view switch to where the user is (see lib/viewSwitch.ts).
   * Positions in the scene are measured from it (see relativeLng in lib/geo.ts).
   */
  unfoldLng: number;
  /**
   * The latitude of the point the globe unfolds around (with unfoldLng): the frame
   * is turned north or south so this latitude lies on its equator (see toFrame in
   * lib/geo.ts). The user's latitude when a view switch starts, easing to 0 (the
   * usual north-up flat map) as it unfolds. 0 whenever no switch is running.
   */
  unfoldLat: number;
  /** The two ends of the view switch that's running, fixed when it starts. null otherwise. */
  switchPath: SwitchPath | null;
  /** The last view switch that finished, so a switch straight back can retrace it. */
  lastSwitchPath: SwitchPath | null;
  /** Flick velocity in px/s. Zero when not gliding. */
  flickVelocity: Vec2;
  /**
   * Where the camera ends up (see lib/viewSwitch.ts): the user's spot during a view
   * switch, home on an idle reset, or an expanded location. null when nothing is running.
   */
  returnTo: CameraSpot | null;
}

/**
 * The two ends of a view switch (see lib/viewSwitch.ts): where the camera is on the
 * globe and where it is on the flat map.
 */
export interface SwitchPath {
  globe: CameraSpot;
  flat: CameraSpot;
}

/** The parts of the camera state that set the scene's frame (see toFrame in lib/geo.ts). */
export type UnfoldFrame = Pick<CameraState, "unfoldLng" | "unfoldLat">;

/**
 * Where a flight is heading: onto the view switch's path, when a switch starts with
 * the camera elsewhere (see lib/viewSwitch.ts), or the spot in returnTo.
 */
export type Goal = "path" | CameraSpot;

/** One camera flight: onto a view switch's path, or to returnTo. */
export interface Flight {
  goal: Goal;
  from: CameraSpot;
  /**
   * The goal as a concrete spot, within the limits of the view it ends in. Its
   * longitude may lie past ±180, so interpolating to it goes the right way round (see flightTarget).
   */
  to: CameraSpot;
  elapsed: number;
  duration: number;
}

/** What stepViewSwitch reads from the store each frame. */
export interface SwitchState extends CameraSpot {
  view: MapView;
  morphProgress: number;
  unfoldLng: number;
  unfoldLat: number;
  switchPath: SwitchPath | null;
  lastSwitchPath: SwitchPath | null;
  returnTo: CameraSpot | null;
}

/** What stepViewSwitch returns for one frame. */
export interface SwitchStep extends CameraSpot {
  morphProgress: number;
  unfoldLng: number;
  unfoldLat: number;
  /** The camera is on the switch's path: the rig must not apply the pan limits, or it would move off it. */
  followsPath: boolean;
  switchPath: SwitchPath | null;
  lastSwitchPath: SwitchPath | null;
  returnTo: CameraSpot | null;
  /** The flight to pass into the next frame. */
  flight: Flight | null;
}
