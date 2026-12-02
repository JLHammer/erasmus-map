/*
 * mapStore.ts: the map's shared state.
 *
 * Holds two kinds of state, and they are read in different ways:
 *
 * - UI state (view, expanded location, selected activity, info, news, settings and
 *   credits panels, docks, touching): changes on user actions. Read it with the hook,
 *   e.g. useMapStore((s) => s.view), so the UI re-renders.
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

import { STILL } from "../../lib/controls";
import { HOME } from "../../lib/geo";
import { isMorphing } from "../../lib/morph";
import { GLOBE_ALTITUDE } from "../../lib/zoom";
import type { LatLng } from "../../types/geo";
import type { CameraSpot, CameraState, MapView } from "../../types/map";
import type { DockSide } from "../../types/settings";

export interface MapState extends CameraState {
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
   * The news panel (the drawer down the left-hand side, see lib/newsDrawer.ts) is open.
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
  /** A finger (or mouse button) is down. Background refetches wait until it lifts. */
  isTouching: boolean;
  /**
   * performance.now() of the last touch start or end on the screen (the map, a panel
   * or a button, not the dock: see useTouchTracking), for the idle reset and the idle spin.
   */
  lastTouchAt: number;
  /**
   * The last touch to start closed the docks (a touch outside them while one was
   * open). It still does whatever it touched, but doesn't count as using the screen,
   * so a visitor folding a dock away doesn't stop the idle spin: the next touch does.
   * Unless it turns into a drag or a pinch on the map (see claimTouch).
   */
  closingTouch: boolean;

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
   * A touch starts, before anything else hears of it (useTouchTracking): whether it's
   * the one that closes the docks (see closingTouch).
   */
  beginTouch: (closesDocks: boolean) => void;
  /**
   * Counts the touch as use of the screen after all, even a closing one: the map was
   * dragged, pinched or switched between 2D and 3D, or a key was pressed.
   */
  claimTouch: (timeMs?: number) => void;
  /**
   * Idle reset: closes the activity panel, the information, settings, accessibility and
   * credits panels and the docks, collapses the location and opens the news list. The
   * camera stays over the same spot, back at the default globe zoom: from the flat map
   * it folds back into the globe there. hooks/useIdleReset.ts calls it three minutes
   * after the last touch, and switches the idle spin back on.
   */
  resetView: () => void;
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
  isTouching: false,
  lastTouchAt: 0,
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
  setCamera: (camera) => set(camera),
  touchStart: (timeMs = performance.now()) =>
    set((s) => ({ isTouching: true, ...(!s.closingTouch && { lastTouchAt: timeMs }) })),
  touchEnd: (timeMs = performance.now()) =>
    set((s) => ({ isTouching: false, ...(!s.closingTouch && { lastTouchAt: timeMs }) })),
  noteTouch: (timeMs = performance.now()) =>
    set((s) => (!s.closingTouch && timeMs > s.lastTouchAt ? { lastTouchAt: timeMs } : s)),
  beginTouch: (closingTouch) =>
    set((s) => (s.closingTouch === closingTouch ? s : { closingTouch })),
  claimTouch: (timeMs = performance.now()) =>
    set((s) => ({ closingTouch: false, lastTouchAt: Math.max(timeMs, s.lastTouchAt) })),
  resetView: () => {
    const s = get();
    const resting = s.returnTo === null && s.morphProgress === (s.view === "flat" ? 1 : 0);
    const backHome = { center: { ...s.center }, altitude: GLOBE_ALTITUDE.default };
    if (s.view === "flat" && resting) {
      // The switch's two ends set here, not by planSwitch (lib/viewSwitch.ts): from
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
    });
  },
}));
