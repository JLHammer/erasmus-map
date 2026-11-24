import { useEffect } from "react";

import { DOCK_ATTRIBUTE } from "../lib/dock";
import { useMapStore } from "./store/mapStore";

/**
 * Counts every touch anywhere on the page as use of the screen (lastTouchAt in
 * mapStore), not only those on the map and the panels: a tap on a button or the dock
 * too, and a key or the mouse wheel while developing. The idle spin waits on it.
 *
 * Touches on the dock and its layers button (ui/Dock.tsx, ui/DockButton.tsx) don't count: its switches work on their own, so
 * e.g. showing the borders doesn't stop the spin, and switching the spin on doesn't
 * cancel itself.
 *
 * Listens in the capture phase, so a handler that stops the event still counts.
 */
export function useTouchTracking() {
  useEffect(() => {
    const note = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(`[${DOCK_ATTRIBUTE}]`)) return;
      useMapStore.getState().noteTouch(event.timeStamp);
    };
    const events = ["pointerdown", "pointerup", "wheel", "keydown"] as const;
    for (const type of events)
      window.addEventListener(type, note, { capture: true, passive: true });
    return () => {
      for (const type of events) window.removeEventListener(type, note, { capture: true });
    };
  }, []);
}
