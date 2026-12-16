import type { LatLng } from "./geo";
import type { DockSide } from "./settings";

export type MapView = "globe" | "flat";

/** A screen-space vector, e.g. a flick velocity in px/s. */
export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Where the scale bar (ui/ScaleBar.tsx) is: dragged `offset` CSS pixels from its corner
 * (right and down), and turned upright or lying flat. See lib/overlay/scaleBarPlace.ts.
 */
export interface ScaleBarPlace {
  offset: Vec2;
  vertical: boolean;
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
  /** Distance from the centre point to the camera, in world units (see lib/camera/zoom.ts). */
  altitude: number;
  /** Linear transition progress, 0 = globe, 1 = flat. Use easedMorph for drawing. */
  morphProgress: number;
  /**
   * The central meridian: the longitude down the middle of the flat map, with the cut
   * along its antimeridian, 180° away. Set by the view switch to where the user is
   * (see lib/camera/viewSwitch.ts), and following the camera on the endless flat map (see
   * lib/map/endlessMap.ts). Positions in the scene are measured from it (see
   * relativeLng in lib/map/geo.ts).
   */
  centralMeridian: number;
  /**
   * The latitude of origin: with centralMeridian, the projection centre the globe
   * unfolds around. The frame is turned north or south so this latitude lies on its
   * equator (see toFrame in lib/map/geo.ts). The user's latitude when a view switch starts,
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
   * Where the camera ends up (see lib/camera/viewSwitch.ts): the user's spot during a view
   * switch, or an expanded location. null when nothing is running.
   */
  returnTo: CameraSpot | null;
  /**
   * How far right the map's middle sits, in CSS pixels, to make room for the news
   * drawer (see lib/overlay/newsDrawer.ts). 0 with it shut, or on a narrow screen.
   */
  viewShiftPx: number;
}

/**
 * The UI part of the map store: changes on user actions, so components may subscribe to
 * it (see hooks/store/mapStore.ts).
 */
export interface MapUiState {
  view: MapView;
  /**
   * The expanded locations: their activities show as chips. Usually one (one pin is
   * one location, which can hold several activities), several for a cluster that
   * can't be split. Empty when nothing is expanded. Expanded locations are left out
   * of clustering, so their pins stay visible.
   */
  expandedLocationIds: readonly string[];
  /**
   * What was last expanded holds only one activity, so its activity panel opens by itself
   * (see ui/ActivityPanel.tsx), on the right. Expanding it closes the panels there, and
   * opening one of them collapses it, as it has no chips to leave open.
   */
  expandedHasOneActivity: boolean;
  /** The activity open in the activity panel, which always shows exactly one activity. */
  selectedActivityId: string | null;
  /**
   * The information panel (Globalisation Office / Erasmus+) is open.
   * Only one panel shows at a time: opening it collapses the map, and expanding a
   * location closes it.
   */
  infoOpen: boolean;
  /**
   * The news panel (the drawer down the left-hand side, see lib/overlay/newsDrawer.ts) is open.
   * It opens by default, so passers-by see the news without touching anything, and
   * comes back with the idle reset. Expanding a location closes it, as the location's
   * chips open on the left, where it sits.
   */
  newsOpen: boolean;
  /** The news item open in the news panel, or null for the list. */
  newsItemId: string | null;
  /**
   * The settings panel is open. It leaves the map as it is, so the effect of a
   * setting can be watched, and the idle reset closes it. It shares the right-hand
   * side with the information panel and the activity panel, so opening one closes the
   * others. An expanded location stays expanded, as its chips are on the left, unless
   * it has only one activity (see expandedHasOneActivity).
   */
  settingsOpen: boolean;
  /**
   * The accessibility panel is open. Like the settings panel it leaves the map as it is,
   * and it takes turns with the others on the right-hand side.
   */
  accessibilityOpen: boolean;
  /**
   * The credits panel (who made the site, and the sources of the textures and map
   * data) is open. Like the information panel, opening it collapses the map and
   * expanding a location closes it, and the idle reset closes it. It opens beside the
   * news drawer, above the ©, so the two can be open at once.
   */
  creditsOpen: boolean;
  /**
   * Which docks (ui/Dock.tsx) are open in place of their icons, on the left and right
   * edges. Both can be open at once. A touch outside both closes them (see Dock), as
   * does the idle reset, and they close on their own when left alone. The panels on
   * a dock's side cover it, so opening one closes that dock.
   */
  docksOpen: Readonly<Record<DockSide, boolean>>;
  /**
   * The sky calendar (ui/SkyCalendar.tsx) is unfolded below its button at the top
   * centre. A touch outside it closes it, as does the idle reset.
   */
  calendarOpen: boolean;
  /**
   * How far the sky's time is from the real time, in milliseconds (lib/sky/skyTime.ts): 0
   * is now. The sky calendar sets it, and the idle reset puts it back to 0. It changes
   * only when a visitor picks a moment, but the scene reads it every frame with
   * useMapStore.getState(), like the camera state.
   */
  skyTimeOffsetMs: number;
  /**
   * Where a visitor has dragged the scale bar, and which way it's turned. Its reset
   * button puts it back in the corner for the way it lies; the idle reset and switching
   * it off lay it flat in its first corner (lib/overlay/scaleBarPlace.ts SCALE_BAR_HOME). Not
   * saved, so a reload puts it back too.
   */
  scaleBar: ScaleBarPlace;
  /** A finger (or mouse button) is down. Background refetches wait until it lifts. */
  isTouching: boolean;
  /**
   * performance.now() of the last touch start or end anywhere on the screen (the map,
   * a panel, a button or a dock: see useTouchTracking), for the idle reset.
   */
  lastTouchAt: number;
  /** A finger (or mouse button) is down on the scene, the globe or flat map itself. */
  touchingScene: boolean;
  /**
   * performance.now() of the last touch start or end on the scene, for the idle spin:
   * only a touch on the map stops it, never one on a button, a panel or a dock.
   */
  sceneTouchAt: number;
  /**
   * performance.now() when the idle spin was last asked to start straight away, without
   * the wait after a touch (lib/camera/idleSpin.ts spinStartsAt): its switch turned on,
   * the globe folded back from 2D with it on (both noticed by scene/CameraRig.tsx), or
   * the spin button tapped while the globe stood still. null until then.
   */
  spinNowAt: number | null;
  /**
   * The globe is turning by itself (the idle spin) right now. scene/CameraRig.tsx writes
   * it, only when it changes, and the spin button (ui/ZoomButtons.tsx) shows it, so the
   * button never offers to stop a globe that a touch has already stopped.
   */
  spinning: boolean;
  /**
   * The last touch to start closed something: the docks or the sky calendar (a touch
   * anywhere outside them while one was open), or the information, settings,
   * accessibility or credits panel (a touch on the scene while one was open). It still
   * does whatever it touched, but doesn't count as using the screen, so a visitor
   * closing something doesn't stop the idle spin: the next touch does. Unless it turns
   * into a drag or a pinch on the map (see claimTouch).
   */
  closingTouch: boolean;
}

/**
 * The two ends of a view switch (see lib/camera/viewSwitch.ts): where the camera is on the
 * globe and where it is on the flat map.
 */
export interface SwitchPath {
  globe: CameraSpot;
  flat: CameraSpot;
}

/**
 * The projection centre: the parts of the camera state that set the scene's frame (see
 * toFrame in lib/map/geo.ts).
 */
export type ProjectionFrame = Pick<CameraState, "centralMeridian" | "originLat">;

/**
 * Where a flight is heading: onto the view switch's path, when a switch starts with
 * the camera elsewhere (see lib/camera/viewSwitch.ts), or the spot in returnTo.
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
