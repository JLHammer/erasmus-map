/*
 * mapStore.ts: the map's shared state.
 *
 * Holds two kinds of state, and they are read in different ways:
 *
 * - UI state (view, expanded location, selected activity, touching): changes on user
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
 * - Expand: one location's activities fanned out as chips around its pin.
 * - Cluster: several nearby locations grouped into one marker by supercluster.
 */

import { create } from "zustand";

import { STILL } from "../../lib/controls";
import { HOME } from "../../lib/geo";
import { GLOBE_ALTITUDE } from "../../lib/zoom";
import type { CameraSpot, CameraState, MapView } from "../../types/map";

interface MapState extends CameraState {
  view: MapView;
  /**
   * The expanded location: its activities show as chips. One pin is one location,
   * which can hold several activities.
   */
  expandedLocationId: string | null;
  /** The activity whose info box is open. The info box always shows exactly one activity. */
  selectedActivityId: string | null;
  /** A finger (or mouse button) is down. Background refetches wait until it lifts. */
  isTouching: boolean;
  /** performance.now() of the last touch start or end, for the idle reset. */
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
   * the previous location. null collapses everything (a tap outside).
   */
  expandLocation: (id: string | null) => void;
  /** Opens the info box for an activity. null closes it and leaves the location expanded. */
  selectActivity: (id: string | null) => void;
  /** Camera writes from the controls and the camera rig. Called every frame, so keep it cheap. */
  setCamera: (camera: Partial<CameraState>) => void;
  touchStart: (timeMs?: number) => void;
  touchEnd: (timeMs?: number) => void;
  /**
   * Idle reset: closes the info box, collapses the location and flies back to the
   * default globe view, unfolding from the flat map first if needed.
   */
  resetView: () => void;
}

/** The default view: over Techcollege at the default globe zoom. A fresh copy each time. */
const homeSpot = (): CameraSpot => ({ center: { ...HOME }, altitude: GLOBE_ALTITUDE.default });

const initialCamera = (): CameraState => ({
  ...homeSpot(),
  morphProgress: 0,
  // Any value works until the first view switch sets it: on the globe it can't be seen.
  unfoldLng: 0,
  unfoldLat: 0,
  switchPath: null,
  lastSwitchPath: null,
  flickVelocity: STILL,
  returnTo: null,
});

export const useMapStore = create<MapState>()((set, get) => ({
  view: "globe",
  expandedLocationId: null,
  selectedActivityId: null,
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
  expandLocation: (expandedLocationId) => set({ expandedLocationId, selectedActivityId: null }),
  selectActivity: (selectedActivityId) => set({ selectedActivityId }),
  setCamera: (camera) => set(camera),
  touchStart: (timeMs = performance.now()) => set({ isTouching: true, lastTouchAt: timeMs }),
  touchEnd: (timeMs = performance.now()) => set({ isTouching: false, lastTouchAt: timeMs }),
  // Centre and altitude stay put: the camera rig flies to returnTo, so nothing snaps.
  resetView: () =>
    set({
      view: "globe",
      flickVelocity: STILL,
      returnTo: homeSpot(),
      // A switch already running is replanned to end at home.
      switchPath: null,
      expandedLocationId: null,
      selectedActivityId: null,
    }),
}));
