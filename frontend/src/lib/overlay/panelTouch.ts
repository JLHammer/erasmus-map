/*
 * panelTouch.ts: makes a touch on a panel or an HTML overlay count as using the screen,
 * like a touch on the map (touchStart and touchEnd in mapStore). While the finger is
 * down, the idle spin, the idle reset and the background refresh hold off.
 */

import type { PointerEvent } from "react";

import { useMapStore } from "../../hooks/store/mapStore";

export function handlePanelPointerDown(event: PointerEvent) {
  useMapStore.getState().touchStart(event.timeStamp);
}

export function handlePanelPointerUp(event: PointerEvent) {
  useMapStore.getState().touchEnd(event.timeStamp);
}

/** Spread onto a panel's outer element: `<Frame {...panelTouchHandlers}>`. */
export const panelTouchHandlers = {
  onPointerDown: handlePanelPointerDown,
  onPointerUp: handlePanelPointerUp,
  onPointerCancel: handlePanelPointerUp,
};
