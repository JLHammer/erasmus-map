/*
 * idleReset.ts: the screen going back to how it starts when nobody has used it for a
 * while (the "Idle reset" requirement), and the page reloading once a night.
 *
 * The idle reset comes IDLE_RESET_DELAY_MS after the last touch (lastTouchAt in
 * mapStore, see useTouchTracking), once per quiet spell: the info box and the panels
 * close, the news list opens and the camera flies home to the globe (mapStore's
 * resetView). It waits while anything still moves and while a dock is open, as the
 * docks' switches don't count as touches and the docks close by themselves (ui/Dock.tsx).
 *
 * Where the idle spin turns the globe doesn't count as a change: the spin starts after
 * IDLE_SPIN_DELAY_MS from wherever the visitor left it (lib/idleSpin.ts), and a
 * minute later the reset would only fly it back for no reason. A zoom still does.
 *
 * The nightly reload picks up a new build and clears whatever a long day has left
 * behind. It waits until nobody has touched the screen for IDLE_RESET_DELAY_MS.
 *
 * hooks/useIdleReset.ts runs both.
 */

import type { LatLng } from "../types/geo";
import type { MapView } from "../types/map";
import { HOME } from "./geo";
import { GLOBE_ALTITUDE } from "./zoom";

/** How long nobody may touch the screen before it resets. Long enough to read an info box. */
export const IDLE_RESET_DELAY_MS = 60_000;

/** The hour (local time) of the nightly reload: 04:00, when the school is empty. */
export const NIGHTLY_RELOAD_HOUR = 4;

/** Closer than this to home, in degrees, counts as home. */
const HOME_TOLERANCE_DEG = 0.01;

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
  center: LatLng;
  altitude: number;
  returnTo: unknown;
  switchPath: unknown;
  flickVelocity: { x: number; y: number };
}

/**
 * What the idle reset should do once the screen has been left alone long enough:
 * - "wait": something still moves (a flight, a switch, a glide) or a dock is open. Ask again.
 * - "reset": something differs from how the screen starts.
 * - "none": it already looks as it starts.
 *
 * `spinTurnsIt`: the idle spin is on and allowed, so where the globe faces doesn't count.
 */
export function idleResetAction(s: ResetState, spinTurnsIt: boolean): "wait" | "reset" | "none" {
  const moving =
    s.returnTo !== null ||
    s.switchPath !== null ||
    s.morphProgress !== (s.view === "flat" ? 1 : 0) ||
    s.flickVelocity.x !== 0 ||
    s.flickVelocity.y !== 0;
  if (moving || s.docksOpen.left || s.docksOpen.right) return "wait";

  const awayFromHome =
    Math.abs(s.center.lat - HOME.lat) > HOME_TOLERANCE_DEG ||
    Math.abs(s.center.lng - HOME.lng) > HOME_TOLERANCE_DEG;
  const changed =
    s.view !== "globe" ||
    s.expandedLocationIds.length > 0 ||
    s.selectedActivityId !== null ||
    s.infoOpen ||
    !s.newsOpen ||
    s.newsItemId !== null ||
    s.settingsOpen ||
    s.accessibilityOpen ||
    s.creditsOpen ||
    Math.abs(s.altitude - GLOBE_ALTITUDE.default) > GLOBE_ALTITUDE.default * 1e-3 ||
    (!spinTurnsIt && awayFromHome);
  return changed ? "reset" : "none";
}

/** The next nightly reload strictly after `after`: today's at NIGHTLY_RELOAD_HOUR, or tomorrow's. */
export function nextNightlyReload(after: Date) {
  const next = new Date(after);
  next.setHours(NIGHTLY_RELOAD_HOUR, 0, 0, 0);
  if (next <= after) {
    next.setDate(next.getDate() + 1);
    // Again, in case a change to or from summer time lies in between.
    next.setHours(NIGHTLY_RELOAD_HOUR, 0, 0, 0);
  }
  return next;
}
