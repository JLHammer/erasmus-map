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
   * The central meridian: the longitude down the middle of the flat map, with the cut
   * along its antimeridian, 180° away. Set by the view switch to where the user is
   * (see lib/viewSwitch.ts), and following the camera on the endless flat map (see
   * lib/endlessMap.ts). Positions in the scene are measured from it (see
   * relativeLng in lib/geo.ts).
   */
  centralMeridian: number;
  /**
   * The latitude of origin: with centralMeridian, the projection centre the globe
   * unfolds around. The frame is turned north or south so this latitude lies on its
   * equator (see toFrame in lib/geo.ts). The user's latitude when a view switch starts,
   * easing to 0 (the usual north-up flat map) as it unfolds. 0 whenever no switch is
   * running.
   */
  originLat: number;
  /** The two ends of the view switch that's running, fixed when it starts. null otherwise. */
  switchPath: SwitchPath | null;
  /** The last view switch that finished, so a switch straight back can retrace it. */
  lastSwitchPath: SwitchPath | null;
  /** Flick velocity in px/s. Zero when not gliding. */
  flickVelocity: Vec2;
  /**
   * Where the camera ends up (see lib/viewSwitch.ts): the user's spot during a view
   * switch, or an expanded location. null when nothing is running.
   */
  returnTo: CameraSpot | null;
  /**
   * How far right the map's middle sits, in CSS pixels, to make room for the news
   * drawer (see lib/newsDrawer.ts). 0 with it shut, or on a narrow screen.
   */
  viewShiftPx: number;
}

/**
 * The two ends of a view switch (see lib/viewSwitch.ts): where the camera is on the
 * globe and where it is on the flat map.
 */
export interface SwitchPath {
  globe: CameraSpot;
  flat: CameraSpot;
}

/**
 * The projection centre: the parts of the camera state that set the scene's frame (see
 * toFrame in lib/geo.ts).
 */
export type ProjectionFrame = Pick<CameraState, "centralMeridian" | "originLat">;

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
   * longitude may lie past ±180, so interpolating to it goes the right way round (see
   * flightTarget).
   */
  to: CameraSpot;
  elapsed: number;
  duration: number;
}

/** What stepViewSwitch reads from the store each frame. */
export interface SwitchState extends CameraSpot {
  view: MapView;
  morphProgress: number;
  centralMeridian: number;
  originLat: number;
  switchPath: SwitchPath | null;
  lastSwitchPath: SwitchPath | null;
  returnTo: CameraSpot | null;
}

/** What stepViewSwitch returns for one frame. */
export interface SwitchStep extends CameraSpot {
  morphProgress: number;
  centralMeridian: number;
  originLat: number;
  /**
   * The camera is on the switch's path: the rig must not apply the pan limits, or it
   * would move off it.
   */
  followsPath: boolean;
  switchPath: SwitchPath | null;
  lastSwitchPath: SwitchPath | null;
  returnTo: CameraSpot | null;
  /** The flight to pass into the next frame. */
  flight: Flight | null;
}

/** The parts of the map's state that decide whether it may spin. */
export interface SpinState {
  view: MapView;
  morphProgress: number;
  isTouching: boolean;
  /** The finger down is the one that closed the docks, which doesn't stop the spin. */
  closingTouch: boolean;
  expandedLocationIds: readonly string[];
  returnTo: unknown;
  flickVelocity: { x: number; y: number };
}

/** The parts of the map's state the idle reset looks at. */
export interface ResetState {
  view: MapView;
  morphProgress: number;
  expandedLocationIds: readonly string[];
  selectedActivityId: string | null;
  infoOpen: boolean;
  newsOpen: boolean;
  newsItemId: string | null;
  settingsOpen: boolean;
  accessibilityOpen: boolean;
  creditsOpen: boolean;
  docksOpen: { left: boolean; right: boolean };
  altitude: number;
  returnTo: unknown;
  switchPath: unknown;
  flickVelocity: { x: number; y: number };
}
