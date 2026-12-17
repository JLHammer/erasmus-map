/*
 * mapStore.ts: the map's shared state.
 *
 * Holds three kinds of state, and they are read in different ways:
 *
 * - UI state (view, expanded location, selected activity, panels, docks, sky calendar
 *   and sky time, scale bar): changes on user actions. Read it with the hook, e.g.
 *   useMapStore((s) => s.view), so the UI re-renders. The scene reads the sky time with
 *   getState() inside useFrame instead, so picking a moment doesn't re-render it.
 * - Interaction state (touches, the idle spin): when the screen was last used, and
 *   whether the globe turns by itself. Written by the page-wide touch listener, the
 *   touch controls and the camera rig; read with getState() by the idle reset, the
 *   background refresh and the camera rig. Only `spinning` is meant for the hook.
 * - Camera state (centre, altitude, morph progress, flick velocity, return spot):
 *   changes every frame. The controls write it, and the scene reads it with
 *   useMapStore.getState() inside useFrame. Never subscribe to it with the hook:
 *   that would re-render React on every frame. The one exception is useZoomLevel
 *   (useZoomLevel.ts, next to this file), which only re-renders when the whole zoom level changes.
 *
 * The store doesn't clamp anything. Its writers apply the limits from zoom.ts and
 * controls.ts, because those need the screen's aspect ratio.
 *
 * Terms, kept apart throughout the code:
 * - Expand: one location's activities fanned out as chips beside its pin. A cluster
 *   that can't be split by zooming in (its places are too close together) expands
 *   all its locations at once, into one stack of chips.
 * - Cluster: several nearby locations grouped into one marker by supercluster.
 */

import { create } from "zustand";

import { STILL } from "../../lib/camera/controls";
import { GLOBE_ALTITUDE } from "../../lib/camera/zoom";
import { pressZoom, releaseZoom } from "../../lib/camera/zoomMotion";
import { HOME } from "../../lib/map/geo";
import { isMorphing } from "../../lib/map/morph";
import { SCALE_BAR_HOME } from "../../lib/overlay/scaleBarPlace";
import { offsetFor } from "../../lib/sky/skyTime";
import type { LatLng } from "../../types/geo";
import type {
  CameraSpot,
  CameraState,
  InteractionState,
  MapUiState,
  MapView,
  Panel,
  RightPanel,
  Vec2,
} from "../../types/map";
import type { DockSide } from "../../types/settings";
import type { ZoomDirection } from "../../types/zoom";

/** How expandLocation and expandLocations are asked to expand. */
export interface ExpandOptions {
  /**
   * Fly this point to the centre of the screen, keeping the zoom, so the chips have
   * room round it. It reuses the view switch's returnTo flight, so drag and pinch
   * pause until it lands.
   */
  flyTo?: LatLng;
  /** What's expanded holds one activity, so its activity panel opens by itself. */
  hasOneActivity?: boolean;
}

/** When a touch happened, and whether it was on the scene. */
export interface TouchOptions {
  /** performance.now() of the touch. Now by default. */
  at?: number;
  /** On the scene (a drag, a pinch, a 2D/3D switch): it also stops the idle spin. */
  onScene?: boolean;
}

/**
 * The whole store: the camera, UI and interaction state (all in types/map.ts) and the
 * actions that change them.
 */
export interface MapState extends CameraState, MapUiState, InteractionState {
  /**
   * Switches view, remembering the current centre and zoom to fly back to after
   * the unfold. Switching again mid-way keeps the original spot, so it still ends
   * where the user started.
   */
  setView: (view: MapView) => void;
  toggleView: () => void;
  /**
   * Expands a location and closes any open activity panel (that activity belongs to the
   * previous location), the information, credits and news panels. With `hasOneActivity`
   * it also closes the other right-hand panels, as its activity panel takes their
   * place. null collapses everything (a tap outside), but leaves the news panel open.
   */
  expandLocation: (id: string | null, options?: ExpandOptions) => void;
  /** Like expandLocation, for several locations at once: a cluster that can't be split. */
  expandLocations: (ids: readonly string[], options?: ExpandOptions) => void;
  /**
   * Collapses everything and flies the camera to `spot`, e.g. into a cluster until it
   * splits. Reuses the view switch's returnTo flight, like expandLocation's flyTo.
   */
  flyTo: (spot: CameraSpot) => void;
  /**
   * Opens the activity panel for an activity, closing the other right-hand panels. null
   * closes it and leaves the location expanded.
   */
  selectActivity: (id: string | null) => void;
  /**
   * Opens or closes a panel. What opening one closes is in PANEL_RULES; closing one
   * closes only it. Closing the news panel leaves the item it showed, so that stays while
   * it slides shut.
   */
  setPanelOpen: (panel: Panel, open: boolean) => void;
  togglePanel: (panel: Panel) => void;
  /** Opens a news item in the news panel. null goes back to the list. */
  openNewsItem: (id: string | null) => void;
  /**
   * Closes everything on the right-hand side (see isRightSideTaken), for the debug
   * panel to take its place.
   */
  closeRightSide: () => void;
  setDockOpen: (side: DockSide, open: boolean) => void;
  toggleDock: (side: DockSide) => void;
  closeDocks: () => void;
  setCalendarOpen: (open: boolean) => void;
  toggleCalendar: () => void;
  /** Makes the sky show `date` now, and run on from it (lib/sky/skyTime.ts). */
  setSkyTime: (date: Date) => void;
  /** The sky back to the real time. */
  resetSkyTime: () => void;
  /** Camera writes from the controls and the camera rig. Called every frame, so keep it cheap. */
  setCamera: (camera: Partial<CameraState>) => void;
  /**
   * A zoom button pressed (lib/camera/zoomMotion.ts pressZoom): it stops the reset
   * button's glide, and quick presses add up. The camera rig moves the camera.
   */
  pressZoomButton: (direction: ZoomDirection) => void;
  /** The zoom button let go: a tap finishes its step, a hold stops about where it is. */
  releaseZoomButton: () => void;
  /** The reset button: glides back to the default zoom, stopping a press's movement. */
  glideToDefaultZoom: () => void;
  /**
   * A finger (or mouse button) goes down anywhere on the page, before anything else hears
   * of it (useTouchTracking). `closes`: it closes something (see closingTouch), so it
   * doesn't count as use of the screen.
   */
  pointerDown: (touch?: { closes?: boolean; at?: number }) => void;
  /** The last finger lifts, anywhere on the page (useTouchTracking). */
  pointerUp: (at?: number) => void;
  /**
   * A finger goes down on, or the last lifts off, the scene (scene/TouchControls.tsx).
   * It stops the idle spin (sceneTouchAt), unless it's a closing touch.
   */
  sceneTouchStart: (at?: number) => void;
  sceneTouchEnd: (at?: number) => void;
  /**
   * Counts the touch as use of the screen after all, even a closing one: a zoom button,
   * a key or the wheel. With `onScene` it also stops the idle spin, as the map was
   * dragged, pinched or switched between 2D and 3D.
   */
  claimTouch: (options?: TouchOptions) => void;
  /**
   * The spin button tapped while the globe stands still: the spin starts now, without
   * the wait after a touch (spinNowAt). It collapses the expanded location and closes
   * its activity panel, as the globe never spins with one expanded. The caller switches
   * the idle spin setting on.
   */
  startSpin: (at?: number) => void;
  /**
   * A tap on the scene: closes the panels it closes (see hasTapClosablePanel,
   * scene/BackgroundTap.tsx).
   */
  closePanels: () => void;
  /**
   * Idle reset: closes the activity panel, the information, settings, accessibility and
   * credits panels, the docks and the sky calendar, puts the sky back to the real time,
   * collapses the location and opens the news list. The camera stays over the same
   * spot, back at the default globe zoom: from the flat map it folds back into the globe
   * there. hooks/useIdleReset.ts calls it three minutes after the last touch, and
   * switches the idle spin back on. It also puts the scale bar back in its corner.
   */
  resetView: () => void;
  /** Drags the scale bar to `offset` from its corner. The caller keeps it on screen. */
  moveScaleBar: (offset: Vec2) => void;
  /** Turns the scale bar upright, or lays it flat again. */
  flipScaleBar: () => void;
  /**
   * Puts the scale bar back in the corner for the way it lies (lib/overlay/scaleBarPlace.ts),
   * or with `layFlat` in its first corner lying flat, as the screen starts.
   */
  resetScaleBar: (options?: { layFlat?: boolean }) => void;
}

/** Nothing expanded. Shared, so the selector's value only changes when something is expanded. */
const NONE: readonly string[] = Object.freeze([]);

/** Both docks closed. Shared, so the selector's value only changes when one opens. */
const DOCKS_CLOSED: Readonly<Record<DockSide, boolean>> = Object.freeze({
  left: false,
  right: false,
});

/**
 * How each panel behaves. Opening one closes the activity panel and the dock on its
 * side, which it covers.
 * - `side`: where it opens. The right-hand panels share one place (rightPanel), so
 *   opening one closes the others. On the left the news drawer and the credits panel
 *   can be open together, so each has its own field (newsOpen, creditsOpen).
 * - `collapses`: "always" collapses the expanded location. "oneActivity" only collapses
 *   one with a single activity, whose activity panel would sit where it opens; a
 *   location with chips stays, as its chips are on the left. The settings and
 *   accessibility panels leave the map as it is, so the effect of a switch can be watched.
 * - `tapCloses`: a tap on the scene closes it (scene/BackgroundTap.tsx, closePanels). Not
 *   the news drawer, which stays open beside the map while it's used.
 */
const PANEL_RULES: Record<
  Panel,
  { side: DockSide; collapses: "always" | "oneActivity"; tapCloses: boolean }
> = {
  info: { side: "right", collapses: "always", tapCloses: true },
  settings: { side: "right", collapses: "oneActivity", tapCloses: true },
  accessibility: { side: "right", collapses: "oneActivity", tapCloses: true },
  news: { side: "left", collapses: "always", tapCloses: false },
  credits: { side: "left", collapses: "always", tapCloses: true },
};

const isRightPanel = (panel: Panel): panel is RightPanel => PANEL_RULES[panel].side === "right";

/** The panels a tap on the scene closes. */
const TAP_CLOSABLE = (Object.keys(PANEL_RULES) as Panel[]).filter((p) => PANEL_RULES[p].tapCloses);

/** Whether `panel` is open. */
export const isPanelOpen = (s: MapUiState, panel: Panel) =>
  panel === "news" ? s.newsOpen : panel === "credits" ? s.creditsOpen : s.rightPanel === panel;

/** Whether a panel is open that a tap on the scene closes (PANEL_RULES' tapCloses). */
export const hasTapClosablePanel = (s: MapUiState) => TAP_CLOSABLE.some((p) => isPanelOpen(s, p));

/**
 * Whether a panel has the right-hand side: the settings, accessibility or information
 * panel, or an activity panel. Any expanded location counts, as whether one shows its
 * activity panel depends on its activities (see ui/ActivityPanel.tsx). The debug panel
 * steps aside for them (ui/DebugPanel.tsx).
 */
export const isRightSideTaken = (s: MapUiState) =>
  s.rightPanel !== null || s.expandedLocationIds.length > 0;

/** Closes the dock on one side, for a panel opening over it. */
const closeDock = (s: MapState, side: DockSide) =>
  s.docksOpen[side] ? { docksOpen: { ...s.docksOpen, [side]: false } } : {};

/** Closes the right-hand panels and the right dock, for an activity panel opening there. */
const closeRightPanels = (s: MapState) => ({ rightPanel: null, ...closeDock(s, "right") });

/**
 * What expanding a location closes on the right. One activity opens its activity panel
 * there, which takes the whole side. Chips sit on the left, so only a panel that never
 * shares the map with an expanded location closes (PANEL_RULES' collapses "always": the
 * information panel).
 */
function makeRoomForLocation(
  s: MapState,
  { hasOneActivity }: { hasOneActivity: boolean },
): Partial<MapState> {
  if (hasOneActivity) return closeRightPanels(s);
  return s.rightPanel && PANEL_RULES[s.rightPanel].collapses === "always"
    ? { rightPanel: null }
    : {};
}

/** What opening `panel` changes, by PANEL_RULES. */
function openPanel(s: MapState, panel: Panel): Partial<MapState> {
  const { side, collapses } = PANEL_RULES[panel];
  const collapse = collapses === "always" || s.expandedHasOneActivity;
  return {
    ...closeDock(s, side),
    selectedActivityId: null,
    ...(collapse && { expandedLocationIds: NONE }),
    ...(isRightPanel(panel) && { rightPanel: panel }),
    ...(panel === "news" && { newsOpen: true, newsItemId: null }),
    ...(panel === "credits" && { creditsOpen: true }),
  };
}

/** What closing `panel` changes: only it. */
function closePanel(s: MapState, panel: Panel): Partial<MapState> {
  if (panel === "news") return { newsOpen: false };
  if (panel === "credits") return { creditsOpen: false };
  return s.rightPanel === panel ? { rightPanel: null } : {};
}

/** The default view: over Techcollege at the default globe zoom. A fresh copy each time. */
const homeSpot = (): CameraSpot => ({ center: { ...HOME }, altitude: GLOBE_ALTITUDE.default });

const initialCamera = (): CameraState => ({
  ...homeSpot(),
  morphProgress: 0,
  // Any value works until the first view switch sets it: on the globe it can't be seen.
  centralMeridian: 0,
  originLat: 0,
  switchPath: null,
  lastSwitchPath: null,
  flickVelocity: STILL,
  zoomMotion: null,
  zoomGlide: null,
  returnTo: null,
  viewShiftPx: 0,
});

export const useMapStore = create<MapState>()((set, get) => ({
  view: "globe",
  expandedLocationIds: NONE,
  expandedHasOneActivity: false,
  selectedActivityId: null,
  rightPanel: null,
  newsOpen: true,
  newsItemId: null,
  creditsOpen: false,
  docksOpen: DOCKS_CLOSED,
  calendarOpen: false,
  skyTimeOffsetMs: 0,
  scaleBar: SCALE_BAR_HOME,
  isTouching: false,
  lastTouchAt: 0,
  touchingScene: false,
  sceneTouchAt: 0,
  spinNowAt: null,
  spinning: false,
  closingTouch: false,
  ...initialCamera(),

  setView: (view) =>
    set((s) =>
      s.view === view
        ? s
        : {
            view,
            flickVelocity: STILL,
            returnTo: s.returnTo ?? { center: s.center, altitude: s.altitude },
          },
    ),
  toggleView: () => get().setView(get().view === "globe" ? "flat" : "globe"),
  expandLocation: (id, options) => get().expandLocations(id ? [id] : NONE, options),
  expandLocations: (ids, { flyTo, hasOneActivity = false } = {}) =>
    set((s) => ({
      expandedLocationIds: ids.length > 0 ? [...ids] : NONE,
      expandedHasOneActivity: hasOneActivity,
      ...makeRoomForLocation(s, { hasOneActivity }),
      selectedActivityId: null,
      creditsOpen: false,
      // A tap on the map (no ids) leaves the news open: only chips need its space.
      ...(ids.length > 0 && { newsOpen: false }),
      ...(flyTo &&
        !isMorphing(s) && {
          flickVelocity: STILL,
          // Mid-flight (e.g. into a cluster), land at the zoom that flight was heading for.
          returnTo: { center: { ...flyTo }, altitude: s.returnTo?.altitude ?? s.altitude },
        }),
    })),
  flyTo: (spot) =>
    set((s) => ({
      expandedLocationIds: NONE,
      selectedActivityId: null,
      ...(s.rightPanel === "info" && { rightPanel: null }),
      creditsOpen: false,
      ...(!isMorphing(s) && {
        flickVelocity: STILL,
        returnTo: { center: { ...spot.center }, altitude: spot.altitude },
      }),
    })),
  selectActivity: (selectedActivityId) =>
    set((s) =>
      selectedActivityId ? { ...closeRightPanels(s), selectedActivityId } : { selectedActivityId },
    ),
  setPanelOpen: (panel, open) => set((s) => (open ? openPanel(s, panel) : closePanel(s, panel))),
  togglePanel: (panel) => get().setPanelOpen(panel, !isPanelOpen(get(), panel)),
  openNewsItem: (newsItemId) => set({ newsItemId }),
  closeRightSide: () => {
    set({ rightPanel: null });
    if (get().expandedLocationIds.length > 0) get().expandLocation(null);
  },
  setDockOpen: (side, open) =>
    set((s) => (s.docksOpen[side] === open ? s : { docksOpen: { ...s.docksOpen, [side]: open } })),
  toggleDock: (side) => get().setDockOpen(side, !get().docksOpen[side]),
  closeDocks: () => set({ docksOpen: DOCKS_CLOSED }),
  setCalendarOpen: (calendarOpen) => set({ calendarOpen }),
  toggleCalendar: () => get().setCalendarOpen(!get().calendarOpen),
  setSkyTime: (date) => set({ skyTimeOffsetMs: offsetFor(date) }),
  resetSkyTime: () => set({ skyTimeOffsetMs: 0 }),
  setCamera: (camera) => set(camera),
  pressZoomButton: (direction) =>
    set((s) => ({ zoomMotion: pressZoom(s.zoomMotion, direction), zoomGlide: null })),
  releaseZoomButton: () =>
    set((s) => (s.zoomMotion ? { zoomMotion: releaseZoom(s.zoomMotion) } : s)),
  glideToDefaultZoom: () => set({ zoomMotion: null, zoomGlide: { from: null, elapsed: 0 } }),
  pointerDown: ({ closes = false, at = performance.now() } = {}) =>
    set((s) => ({
      isTouching: true,
      closingTouch: closes,
      ...(!closes && { lastTouchAt: Math.max(at, s.lastTouchAt) }),
    })),
  pointerUp: (at = performance.now()) =>
    set((s) => ({
      isTouching: false,
      ...(!s.closingTouch && { lastTouchAt: Math.max(at, s.lastTouchAt) }),
    })),
  sceneTouchStart: (at = performance.now()) =>
    set((s) => ({ touchingScene: true, ...(!s.closingTouch && { sceneTouchAt: at }) })),
  sceneTouchEnd: (at = performance.now()) =>
    set((s) => ({ touchingScene: false, ...(!s.closingTouch && { sceneTouchAt: at }) })),
  claimTouch: ({ at = performance.now(), onScene = false } = {}) =>
    set((s) => ({
      closingTouch: false,
      lastTouchAt: Math.max(at, s.lastTouchAt),
      ...(onScene && { sceneTouchAt: Math.max(at, s.sceneTouchAt) }),
    })),
  startSpin: (at = performance.now()) =>
    set({ spinNowAt: at, expandedLocationIds: NONE, selectedActivityId: null }),
  closePanels: () =>
    set((s) =>
      hasTapClosablePanel(s)
        ? TAP_CLOSABLE.reduce((change, p) => ({ ...change, ...closePanel(s, p) }), {})
        : s,
    ),
  resetView: () => {
    const s = get();
    const resting = s.returnTo === null && s.morphProgress === (s.view === "flat" ? 1 : 0);
    const backHome = { center: { ...s.center }, altitude: GLOBE_ALTITUDE.default };
    if (s.view === "flat" && resting) {
      // The switch's two ends set here, not by planSwitch (lib/camera/viewSwitch.ts): from
      // where the camera is, so it unfolds at once, to the default zoom on the globe.
      set({
        view: "globe",
        flickVelocity: STILL,
        returnTo: backHome,
        switchPath: { flat: { center: { ...s.center }, altitude: s.altitude }, globe: backHome },
      });
    } else if (s.view === "flat") {
      s.setView("globe");
    } else if (resting && s.altitude !== GLOBE_ALTITUDE.default) {
      // A zoom on the spot, as a flight, so nothing snaps.
      set({ flickVelocity: STILL, returnTo: backHome });
    }
    set({
      zoomMotion: null,
      zoomGlide: null,
      expandedLocationIds: NONE,
      selectedActivityId: null,
      rightPanel: null,
      newsOpen: true,
      newsItemId: null,
      creditsOpen: false,
      docksOpen: DOCKS_CLOSED,
      calendarOpen: false,
      skyTimeOffsetMs: 0,
      scaleBar: SCALE_BAR_HOME,
    });
  },
  moveScaleBar: (offset) => set((s) => ({ scaleBar: { ...s.scaleBar, offset } })),
  flipScaleBar: () => set((s) => ({ scaleBar: { ...s.scaleBar, vertical: !s.scaleBar.vertical } })),
  resetScaleBar: ({ layFlat = false } = {}) =>
    set((s) => ({
      scaleBar:
        layFlat || !s.scaleBar.vertical ? SCALE_BAR_HOME : { ...SCALE_BAR_HOME, vertical: true },
    })),
}));
