/*
 * idleReset.ts: the screen's panels going back to how they start when nobody has used
 * it for a while (the "Idle reset" requirement), and the page reloading once a night.
 *
 * The idle reset comes IDLE_RESET_DELAY_MS after the last touch (lastTouchAt in
 * mapStore, see useTouchTracking), once per quiet spell: the activity panel and the
 * other panels and the sky calendar close, the sky goes back to the real time, the
 * expanded location collapses, the news list opens, the flat
 * map folds back into the globe and the idle spin is switched back on (mapStore's
 * resetView, and the idleSpin setting). It waits while anything still moves and while
 * a dock is open, until the dock closes by itself (ui/Dock.tsx).
 *
 * The camera stays over the spot where the visitor left it, so the globe doesn't fly
 * home, but goes back to the default zoom: on the spot on the globe, or as the flat map
 * folds back into the globe over it. The spin then carries on from there
 * (lib/camera/idleSpin.ts). Builds with the debug tools can pause the reset from the debug
 * panel (window.__pauseIdleReset); production can't.
 *
 * The nightly reload picks up a new build and clears whatever a long day has left
 * behind. It waits until nobody has touched the screen for IDLE_RESET_DELAY_MS.
 *
 * hooks/useIdleReset.ts runs both.
 */

import type { CameraState, MapUiState } from "../../types/map";
import { GLOBE_ALTITUDE } from "../camera/zoom";
import { isMorphing } from "../map/morph";
import { isScaleBarHome } from "./scaleBarPlace";

/** The parts of the map's state the idle reset looks at. */
export interface ResetState
  extends
    Pick<CameraState, "altitude" | "morphProgress" | "returnTo" | "switchPath" | "flickVelocity">,
    Pick<
      MapUiState,
      | "view"
      | "expandedLocationIds"
      | "selectedActivityId"
      | "infoOpen"
      | "newsOpen"
      | "newsItemId"
      | "settingsOpen"
      | "accessibilityOpen"
      | "creditsOpen"
      | "docksOpen"
      | "calendarOpen"
      | "skyTimeOffsetMs"
      | "scaleBar"
    > {}

/**
 * How long nobody may touch the screen before it resets. Long enough to read a long
 * activity panel without touching it: on the kiosk only touches count, not reading.
 */
export const IDLE_RESET_DELAY_MS = 180_000;

/** The hour (local time) of the nightly reload: 04:00, when the school is empty. */
export const NIGHTLY_RELOAD_HOUR = 4;

/**
 * What the idle reset should do once the screen has been left alone long enough:
 * - "wait": something still moves (a flight, a switch, a glide) or a dock is open. Ask again.
 * - "reset": a panel, the view, the zoom, the sky's time, the scale bar's place or the
 *   spin switch differs from how the screen starts. Where the globe faces doesn't count.
 * - "none": they already are as the screen starts.
 *
 * `spinOn`: the idleSpin setting, which the reset switches back on.
 */
export function idleResetAction(s: ResetState, spinOn: boolean): "wait" | "reset" | "none" {
  const moving =
    s.returnTo !== null ||
    s.switchPath !== null ||
    isMorphing(s) ||
    s.flickVelocity.x !== 0 ||
    s.flickVelocity.y !== 0;
  if (moving || s.docksOpen.left || s.docksOpen.right) return "wait";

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
    s.calendarOpen ||
    s.skyTimeOffsetMs !== 0 ||
    !isScaleBarHome(s.scaleBar) ||
    Math.abs(s.altitude - GLOBE_ALTITUDE.default) > GLOBE_ALTITUDE.default * 1e-3 ||
    !spinOn;
  return changed ? "reset" : "none";
}

/**
 * The next nightly reload strictly after `after`: today's at NIGHTLY_RELOAD_HOUR, or
 * tomorrow's.
 */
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
