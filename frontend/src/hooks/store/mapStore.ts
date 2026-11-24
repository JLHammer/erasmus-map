/*
 * mapStore.ts: the map's shared state.
 *
 * Holds two kinds of state, and they are read in different ways:
 *
 * - UI state (view, expanded location, selected activity, info, news, settings and credits panels, dock, touching): changes on user
 *   actions. Read it with the hook, e.g. useMapStore((s) => s.view), so the UI
 *   re-renders.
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

export interface MapState extends CameraState {
  view: MapView;
  /**
   * The expanded locations: their activities show as chips. Usually one (one pin is
   * one location, which can hold several activities), several for a cluster that
   * can't be split. Empty when nothing is expanded. Expanded locations are left out
   * of clustering, so their pins stay visible.
   */
  expandedLocationIds: readonly string[];
  /** The activity whose info box is open. The info box always shows exactly one activity. */
  selectedActivityId: string | null;
  /**
   * The information panel (Globalisation Office / Erasmus+) is open.
   * Only one panel shows at a time: opening it collapses the map, and expanding a
   * location closes it.
   */
  infoOpen: boolean;
  /**
   * The news panel is open. It opens by default, so passers-by see the news without
   * touching anything, and comes back with the idle reset. Expanding a location closes
   * it, as the location's chips open on the left, where it sits.
   */
  newsOpen: boolean;
  /** The news item open in the news panel, or null for the list. */
  newsItemId: string | null;
  /**
   * The settings panel is open. It leaves the map as it is, so the effect of a
   * setting can be watched, and the idle reset closes it. It shares the right-hand
   * side with the information panel and the info box, so opening one closes the
   * others. An expanded location stays expanded: its chips are on the left.
   */
  settingsOpen: boolean;
  /**
   * The credits panel (who made the site, and the sources of the textures and map
   * data) is open. Like the information panel, opening it collapses the map and
   * expanding a location closes it. It and the news panel share the left-hand side,
   * so opening one closes the other, and the idle reset closes it.
   */
  creditsOpen: boolean;
  /**
   * The dock (ui/Dock.tsx) is open in place of its layers icon. It shares no space
   * with the panels, but a touch anywhere outside it closes it (see Dock), as does the
   * idle reset, and it closes on its own when left alone.
   */
  dockOpen: boolean;
  /** A finger (or mouse button) is down. Background refetches wait until it lifts. */
  isTouching: boolean;
  /**
   * performance.now() of the last touch start or end on the screen (the map, a panel
   * or a button, not the dock: see useTouchTracking), for the idle reset and the idle spin.
   */
  lastTouchAt: number;

  /**
   * Switches view, remembering the current centre and zoom to fly back to after
   * the unfold. Switching again mid-way keeps the original spot, so it still ends
   * where the user started.
   */
  setView: (view: MapView) => void;
  toggleView: () => void;
  /**
   * Expands a location and closes any open info box, since that activity belongs to
   * the previous location, the information, credits and news panels. null collapses everything (a
   * tap outside), but leaves the news panel open.
   *
   * With `flyTo`, the camera also flies that point to the centre of the screen,
   * keeping the zoom, so the location's chips have room around it. It reuses the
   * view switch's returnTo flight, so drag and pinch pause until it lands.
   */
  expandLocation: (id: string | null, flyTo?: LatLng) => void;
  /** Like expandLocation, for several locations at once: a cluster that can't be split. */
  expandLocations: (ids: readonly string[], flyTo?: LatLng) => void;
  /**
   * Collapses everything and flies the camera to `spot`, e.g. into a cluster until it
   * splits. Reuses the view switch's returnTo flight, like expandLocation's flyTo.
   */
  flyTo: (spot: CameraSpot) => void;
  /** Opens the info box for an activity, closing the settings panel. null closes it and leaves the location expanded. */
  selectActivity: (id: string | null) => void;
  /** Opens or closes the information panel. Opening it collapses the expanded location and closes the settings panel. */
  setInfoOpen: (open: boolean) => void;
  toggleInfo: () => void;
  /** Opens or closes the news panel, at the list. Opening it collapses the expanded location and closes the credits panel. */
  setNewsOpen: (open: boolean) => void;
  toggleNews: () => void;
  /** Opens a news item in the news panel. null goes back to the list. */
  openNewsItem: (id: string | null) => void;
  /** Opens or closes the settings panel. Opening it closes the information panel and the info box. */
  setSettingsOpen: (open: boolean) => void;
  toggleSettings: () => void;
  /** Opens or closes the credits panel. Opening it collapses the expanded location and closes the news panel. */
  setCreditsOpen: (open: boolean) => void;
  toggleCredits: () => void;
  setDockOpen: (open: boolean) => void;
  toggleDock: () => void;
  /** Camera writes from the controls and the camera rig. Called every frame, so keep it cheap. */
  setCamera: (camera: Partial<CameraState>) => void;
  touchStart: (timeMs?: number) => void;
  touchEnd: (timeMs?: number) => void;
  /**
   * Notes a touch somewhere on the screen without marking a finger as down, from the
   * page-wide listener (useTouchTracking), so a tap on any button counts as use.
   */
  noteTouch: (timeMs?: number) => void;
  /**
   * Idle reset: closes the info box, the information, settings and credits panels and the dock, collapses the location, opens
   * the news list and flies back to the default globe view, unfolding from the flat map first
   * if needed.
   */
  resetView: () => void;
}

/** Nothing expanded. Shared, so the selector's value only changes when something is expanded. */
const NONE: readonly string[] = Object.freeze([]);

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
});

export const useMapStore = create<MapState>()((set, get) => ({
  view: "globe",
  expandedLocationIds: NONE,
  selectedActivityId: null,
  infoOpen: false,
  newsOpen: true,
  newsItemId: null,
  settingsOpen: false,
  creditsOpen: false,
  dockOpen: false,
  isTouching: false,
  lastTouchAt: 0,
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
  expandLocation: (id, flyTo) => get().expandLocations(id ? [id] : NONE, flyTo),
  expandLocations: (ids, flyTo) =>
    set((s) => ({
      expandedLocationIds: ids.length > 0 ? [...ids] : NONE,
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
    set(selectedActivityId ? { selectedActivityId, settingsOpen: false } : { selectedActivityId }),
  setInfoOpen: (infoOpen) =>
    set(
      infoOpen
        ? { infoOpen, settingsOpen: false, expandedLocationIds: NONE, selectedActivityId: null }
        : { infoOpen },
    ),
  toggleInfo: () => get().setInfoOpen(!get().infoOpen),
  setNewsOpen: (newsOpen) =>
    set(
      newsOpen
        ? {
            newsOpen,
            newsItemId: null,
            creditsOpen: false,
            expandedLocationIds: NONE,
            selectedActivityId: null,
          }
        : { newsOpen, newsItemId: null },
    ),
  toggleNews: () => get().setNewsOpen(!get().newsOpen),
  openNewsItem: (newsItemId) => set({ newsItemId }),
  setSettingsOpen: (settingsOpen) =>
    set(
      settingsOpen ? { settingsOpen, infoOpen: false, selectedActivityId: null } : { settingsOpen },
    ),
  toggleSettings: () => get().setSettingsOpen(!get().settingsOpen),
  setCreditsOpen: (creditsOpen) =>
    set(
      creditsOpen
        ? {
            creditsOpen,
            newsOpen: false,
            newsItemId: null,
            expandedLocationIds: NONE,
            selectedActivityId: null,
          }
        : { creditsOpen },
    ),
  toggleCredits: () => get().setCreditsOpen(!get().creditsOpen),
  setDockOpen: (dockOpen) => set({ dockOpen }),
  toggleDock: () => get().setDockOpen(!get().dockOpen),
  setCamera: (camera) => set(camera),
  touchStart: (timeMs = performance.now()) => set({ isTouching: true, lastTouchAt: timeMs }),
  touchEnd: (timeMs = performance.now()) => set({ isTouching: false, lastTouchAt: timeMs }),
  noteTouch: (timeMs = performance.now()) =>
    set((s) => (timeMs > s.lastTouchAt ? { lastTouchAt: timeMs } : s)),
  // Centre and altitude stay put: the camera rig flies to returnTo, so nothing snaps.
  resetView: () =>
    set({
      view: "globe",
      flickVelocity: STILL,
      returnTo: homeSpot(),
      // A switch already running is replanned to end at home.
      switchPath: null,
      expandedLocationIds: NONE,
      selectedActivityId: null,
      infoOpen: false,
      newsOpen: true,
      newsItemId: null,
      settingsOpen: false,
      creditsOpen: false,
      dockOpen: false,
    }),
}));
