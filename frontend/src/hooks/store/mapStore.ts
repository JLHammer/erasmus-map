/*
 * mapStore.ts: the map's shared state.
 *
 * Holds two kinds of state, and they are read in different ways:
 *
 * - UI state (view, expanded location, selected activity, info, news, settings and
 *   credits panels, docks, sky calendar and sky time, touching): changes on user
 *   actions. Read it with the hook, e.g. useMapStore((s) => s.view), so the UI
 *   re-renders. The scene reads the sky time with getState() inside useFrame instead,
 *   so picking a moment doesn't re-render it.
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
import { HOME } from "../../lib/map/geo";
import { isMorphing } from "../../lib/map/morph";
import { SCALE_BAR_HOME } from "../../lib/overlay/scaleBarPlace";
import { offsetFor } from "../../lib/sky/skyTime";
import type { LatLng } from "../../types/geo";
import type { CameraSpot, CameraState, MapUiState, MapView, Vec2 } from "../../types/map";
import type { DockSide } from "../../types/settings";

/**
 * The whole store: the camera state, the UI state (both in types/map.ts) and the
 * actions that change them.
 */
export interface MapState extends CameraState, MapUiState {
  /**
   * Switches view, remembering the current centre and zoom to fly back to after
   * the unfold. Switching again mid-way keeps the original spot, so it still ends
   * where the user started.
   */
  setView: (view: MapView) => void;
  toggleView: () => void;
  /**
   * Expands a location and closes any open activity panel, since that activity belongs to
   * the previous location, the information, credits and news panels. null collapses everything (a
   * tap outside), but leaves the news panel open.
   *
   * With `flyTo`, the camera also flies that point to the centre of the screen,
   * keeping the zoom, so the location's chips have room around it. It reuses the
   * view switch's returnTo flight, so drag and pinch pause until it lands.
   */
  expandLocation: (id: string | null, flyTo?: LatLng, hasOneActivity?: boolean) => void;
  /** Like expandLocation, for several locations at once: a cluster that can't be split. */
  expandLocations: (ids: readonly string[], flyTo?: LatLng, hasOneActivity?: boolean) => void;
  /**
   * Collapses everything and flies the camera to `spot`, e.g. into a cluster until it
   * splits. Reuses the view switch's returnTo flight, like expandLocation's flyTo.
   */
  flyTo: (spot: CameraSpot) => void;
  /**
   * Opens the activity panel for an activity, closing the settings and accessibility
   * panels. null closes it and leaves the location expanded.
   */
  selectActivity: (id: string | null) => void;
  /**
   * Opens or closes the information panel. Opening it collapses the expanded location and
   * closes the settings and accessibility panels.
   */
  setInfoOpen: (open: boolean) => void;
  toggleInfo: () => void;
  /**
   * Opens or closes the news panel. Opening it starts at the list and collapses the
   * expanded location. Closing it leaves the item it showed, so that stays while it slides shut.
   */
  setNewsOpen: (open: boolean) => void;
  toggleNews: () => void;
  /** Opens a news item in the news panel. null goes back to the list. */
  openNewsItem: (id: string | null) => void;
  /**
   * Opens or closes the settings panel. Opening it closes the others on the right: the
   * accessibility and information panels and the activity panel.
   */
  setSettingsOpen: (open: boolean) => void;
  toggleSettings: () => void;
  /**
   * Opens or closes the accessibility panel. Opening it closes the others on the right,
   * as with the settings panel.
   */
  setAccessibilityOpen: (open: boolean) => void;
  toggleAccessibility: () => void;
  /** Opens or closes the credits panel. Opening it collapses the expanded location. */
  setCreditsOpen: (open: boolean) => void;
  toggleCredits: () => void;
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
  /** A finger down and up. Both count as use of the screen, except for a closing touch. */
  touchStart: (timeMs?: number) => void;
  touchEnd: (timeMs?: number) => void;
  /**
   * Notes a touch somewhere on the screen without marking a finger as down, from the
   * page-wide listener (useTouchTracking), so a tap on any button counts as use.
   * Not for a closing touch.
   */
  noteTouch: (timeMs?: number) => void;
  /**
   * A finger goes down on, or the last lifts off, the scene: like touchStart and
   * touchEnd, and it also stops the idle spin (sceneTouchAt), unless it's a closing touch.
   */
  sceneTouchStart: (timeMs?: number) => void;
  sceneTouchEnd: (timeMs?: number) => void;
  /**
   * A touch starts, before anything else hears of it (useTouchTracking): whether it
   * closes something (see closingTouch).
   */
  beginTouch: (closes: boolean) => void;
  /**
   * Counts the touch as use of the screen after all, even a closing one: a zoom button,
   * a key or the wheel. `onScene`: it also stops the idle spin, as the map was dragged,
   * pinched or switched between 2D and 3D.
   */
  claimTouch: (timeMs?: number, onScene?: boolean) => void;
  /**
   * The spin button tapped while the globe stands still: the spin starts now, without
   * the wait after a touch (spinNowAt). It collapses the expanded location and closes
   * its activity panel, as the globe never spins with one expanded. The caller switches
   * the idle spin setting on.
   */
  startSpin: (timeMs?: number) => void;
  /**
   * A tap on the scene: closes the information, settings, accessibility and credits
   * panels (scene/BackgroundTap.tsx).
   */
  closePanels: () => void;
  /**
   * Idle reset: closes the activity panel, the information, settings, accessibility and
   * credits panels, the docks and the sky calendar, puts the sky back to the real time,
   * collapses the location and opens the news list. The
   * camera stays over the same spot, back at the default globe zoom: from the flat map
   * it folds back into the globe there. hooks/useIdleReset.ts calls it three minutes
   * after the last touch, and switches the idle spin back on. It also puts the scale bar
   * back in its corner.
   */
  resetView: () => void;
  /** Drags the scale bar to `offset` from its corner. The caller keeps it on screen. */
  moveScaleBar: (offset: Vec2) => void;
  /** Turns the scale bar upright, or lays it flat again. */
  flipScaleBar: () => void;
  /**
   * Puts the scale bar back in the corner for the way it lies (lib/overlay/scaleBarPlace.ts), or
   * with `layFlat` in its first corner lying flat, as the screen starts.
   */
  resetScaleBar: (layFlat?: boolean) => void;
}

/** Nothing expanded. Shared, so the selector's value only changes when something is expanded. */
const NONE: readonly string[] = Object.freeze([]);

/** Both docks closed. Shared, so the selector's value only changes when one opens. */
const DOCKS_CLOSED: Readonly<Record<DockSide, boolean>> = Object.freeze({
  left: false,
  right: false,
});

/** Closes the dock on one side, for a panel opening over it. */
const closeDock = (s: MapState, side: DockSide) =>
  s.docksOpen[side] ? { docksOpen: { ...s.docksOpen, [side]: false } } : {};

/**
 * What a panel opening on the right closes: the other panels there and the right dock.
 * Only one panel shows on each side at a time.
 */
const closeRightPanels = (s: MapState) => ({
  settingsOpen: false,
  accessibilityOpen: false,
  infoOpen: false,
  ...closeDock(s, "right"),
});

/**
 * Whether a panel has the right-hand side: the settings, accessibility or information
 * panel, or an activity panel. Any expanded location counts, as whether one shows its
 * activity panel depends on its activities (see ui/ActivityPanel.tsx). The debug panel
 * steps aside for them (ui/DebugPanel.tsx).
 */
export const isRightSideTaken = (s: MapState) =>
  s.settingsOpen || s.accessibilityOpen || s.infoOpen || s.expandedLocationIds.length > 0;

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
  returnTo: null,
  viewShiftPx: 0,
});

export const useMapStore = create<MapState>()((set, get) => ({
  view: "globe",
  expandedLocationIds: NONE,
  expandedHasOneActivity: false,
  selectedActivityId: null,
  infoOpen: false,
  newsOpen: true,
  newsItemId: null,
  settingsOpen: false,
  accessibilityOpen: false,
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
  expandLocation: (id, flyTo, hasOneActivity) =>
    get().expandLocations(id ? [id] : NONE, flyTo, hasOneActivity),
  expandLocations: (ids, flyTo, hasOneActivity = false) =>
    set((s) => ({
      expandedLocationIds: ids.length > 0 ? [...ids] : NONE,
      expandedHasOneActivity: hasOneActivity,
      ...(hasOneActivity && closeRightPanels(s)),
      selectedActivityId: null,
      infoOpen: false,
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
      infoOpen: false,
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
  setInfoOpen: (infoOpen) =>
    set((s) =>
      infoOpen
        ? {
            ...closeRightPanels(s),
            infoOpen,
            expandedLocationIds: NONE,
            selectedActivityId: null,
          }
        : { infoOpen },
    ),
  toggleInfo: () => get().setInfoOpen(!get().infoOpen),
  setNewsOpen: (newsOpen) =>
    set((s) =>
      newsOpen
        ? {
            newsOpen,
            ...closeDock(s, "left"),
            newsItemId: null,
            expandedLocationIds: NONE,
            selectedActivityId: null,
          }
        : { newsOpen },
    ),
  toggleNews: () => get().setNewsOpen(!get().newsOpen),
  openNewsItem: (newsItemId) => set({ newsItemId }),
  setSettingsOpen: (settingsOpen) =>
    set((s) =>
      settingsOpen
        ? {
            ...closeRightPanels(s),
            settingsOpen,
            selectedActivityId: null,
            ...(s.expandedHasOneActivity && { expandedLocationIds: NONE }),
          }
        : { settingsOpen },
    ),
  toggleSettings: () => get().setSettingsOpen(!get().settingsOpen),
  setAccessibilityOpen: (accessibilityOpen) =>
    set((s) =>
      accessibilityOpen
        ? {
            ...closeRightPanels(s),
            accessibilityOpen,
            selectedActivityId: null,
            ...(s.expandedHasOneActivity && { expandedLocationIds: NONE }),
          }
        : { accessibilityOpen },
    ),
  toggleAccessibility: () => get().setAccessibilityOpen(!get().accessibilityOpen),
  setCreditsOpen: (creditsOpen) =>
    set((s) =>
      creditsOpen
        ? {
            creditsOpen,
            ...closeDock(s, "left"),
            expandedLocationIds: NONE,
            selectedActivityId: null,
          }
        : { creditsOpen },
    ),
  toggleCredits: () => get().setCreditsOpen(!get().creditsOpen),
  closeRightSide: () => {
    set({ settingsOpen: false, accessibilityOpen: false, infoOpen: false });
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
  touchStart: (timeMs = performance.now()) =>
    set((s) => ({ isTouching: true, ...(!s.closingTouch && { lastTouchAt: timeMs }) })),
  touchEnd: (timeMs = performance.now()) =>
    set((s) => ({ isTouching: false, ...(!s.closingTouch && { lastTouchAt: timeMs }) })),
  noteTouch: (timeMs = performance.now()) =>
    set((s) => (!s.closingTouch && timeMs > s.lastTouchAt ? { lastTouchAt: timeMs } : s)),
  sceneTouchStart: (timeMs = performance.now()) =>
    set((s) => ({
      isTouching: true,
      touchingScene: true,
      ...(!s.closingTouch && { lastTouchAt: timeMs, sceneTouchAt: timeMs }),
    })),
  sceneTouchEnd: (timeMs = performance.now()) =>
    set((s) => ({
      isTouching: false,
      touchingScene: false,
      ...(!s.closingTouch && { lastTouchAt: timeMs, sceneTouchAt: timeMs }),
    })),
  beginTouch: (closingTouch) =>
    set((s) => (s.closingTouch === closingTouch ? s : { closingTouch })),
  claimTouch: (timeMs = performance.now(), onScene = false) =>
    set((s) => ({
      closingTouch: false,
      lastTouchAt: Math.max(timeMs, s.lastTouchAt),
      ...(onScene && { sceneTouchAt: Math.max(timeMs, s.sceneTouchAt) }),
    })),
  startSpin: (timeMs = performance.now()) =>
    set({ spinNowAt: timeMs, expandedLocationIds: NONE, selectedActivityId: null }),
  closePanels: () =>
    set((s) =>
      s.infoOpen || s.settingsOpen || s.accessibilityOpen || s.creditsOpen
        ? { infoOpen: false, settingsOpen: false, accessibilityOpen: false, creditsOpen: false }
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
      expandedLocationIds: NONE,
      selectedActivityId: null,
      infoOpen: false,
      newsOpen: true,
      newsItemId: null,
      settingsOpen: false,
      accessibilityOpen: false,
      creditsOpen: false,
      docksOpen: DOCKS_CLOSED,
      calendarOpen: false,
      skyTimeOffsetMs: 0,
      scaleBar: SCALE_BAR_HOME,
    });
  },
  moveScaleBar: (offset) => set((s) => ({ scaleBar: { ...s.scaleBar, offset } })),
  flipScaleBar: () => set((s) => ({ scaleBar: { ...s.scaleBar, vertical: !s.scaleBar.vertical } })),
  resetScaleBar: (layFlat = false) =>
    set((s) => ({
      scaleBar:
        layFlat || !s.scaleBar.vertical ? SCALE_BAR_HOME : { ...SCALE_BAR_HOME, vertical: true },
    })),
}));
