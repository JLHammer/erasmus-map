/*
 * wheelZoom.ts: the mouse wheel and a trackpad pinch zoom the map, for development on a
 * desktop or a laptop. Over the map (scene/TouchControls.tsx), and over the scale bar
 * (ui/ScaleBar.tsx), which lies on the map: the wheel goes on zooming under it.
 *
 * Like the zoom buttons, it doesn't stop the idle spin. While a view switch runs (see
 * viewSwitch.ts), it does nothing. Plain logic: the two listeners write the altitude.
 */

import type { CameraState } from "../../types/map";
import { isSwitching } from "./viewSwitch";
import { trackpadPinchAltitude, wheelAltitude } from "./zoom";

/** A wheel step counted in lines or pages, in pixels: as @use-gesture counts them. */
const LINE_PX = 40;
const PAGE_PX = 800;

/** The wheel's step down, in pixels. Firefox counts a mouse wheel's in lines. */
function wheelDeltaY(event: WheelEvent) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return event.deltaY * LINE_PX;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return event.deltaY * PAGE_PX;
  return event.deltaY;
}

/**
 * The altitude one wheel event zooms to from `camera`'s, or null while a view switch
 * runs. The caller writes it to the map store. Needs a listener that isn't passive.
 */
export function wheelZoomAltitude(
  camera: Parameters<typeof isSwitching>[0] & Pick<CameraState, "altitude">,
  event: WheelEvent,
) {
  // The browser sends a trackpad pinch as wheel events with ctrlKey set.
  const trackpadPinch = event.ctrlKey;
  if (trackpadPinch) event.preventDefault(); // or the browser zooms the page
  if (isSwitching(camera)) return null;
  const zoom = trackpadPinch ? trackpadPinchAltitude : wheelAltitude;
  return zoom(camera.altitude, wheelDeltaY(event));
}
