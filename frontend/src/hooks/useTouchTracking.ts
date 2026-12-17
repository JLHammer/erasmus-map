import { useEffect } from "react";

import { DOCK_ATTRIBUTE } from "../lib/overlay/dock";
import { sceneTapPanelOpen } from "../lib/overlay/sceneTap";
import { SKY_CALENDAR_ATTRIBUTE } from "../lib/sky/skyTime";
import { hasTapClosablePanel, useMapStore } from "./store/mapStore";

/**
 * The one place that hears every touch on the page, the map, the panels, the buttons
 * and the docks alike, and tells the map store (pointerDown and pointerUp):
 *
 * - Whether a finger is down (isTouching), so background refetches and the idle reset
 *   wait until the last one lifts.
 * - When the screen was last used (lastTouchAt), for the idle reset. A key or the mouse
 *   wheel counts too, while developing.
 * - Whether the touch closes something (closingTouch), marked as it starts, before the
 *   map, the panels, the docks and the calendar hear of it: a touch anywhere outside the
 *   docks or the sky calendar while one is open, and a touch on the scene while a panel
 *   a tap there closes is open (scene/BackgroundTap.tsx). Such a touch doesn't count as
 *   use, so closing something doesn't stop the idle spin: the next touch does.
 *
 * The idle spin only waits on touches on the scene itself (sceneTouchAt, noted by
 * scene/TouchControls.tsx): a button, a panel or a dock never stops it.
 *
 * Listens in the capture phase, so a handler that stops the event still counts. It's
 * added when the app starts, so on the window it hears a touch before an open dock's or
 * the calendar's own listener (ui/Dock.tsx, ui/SkyCalendar.tsx) closes it.
 */
export function useTouchTracking() {
  useEffect(() => {
    // The fingers down. The touch only ends when the last one lifts.
    const pointers = new Set<number>();

    const handlePointerDown = (event: PointerEvent) => {
      // The mouse keeps its id: pressed again, its last release happened outside the page.
      if (pointers.has(event.pointerId)) pointers.clear();
      const first = pointers.size === 0;
      pointers.add(event.pointerId);
      if (!first) return;
      const s = useMapStore.getState();
      const target = event.target instanceof Element ? event.target : null;
      const inDock = target?.closest(`[${DOCK_ATTRIBUTE}]`) != null;
      const inCalendar = target?.closest(`[${SKY_CALENDAR_ATTRIBUTE}]`) != null;
      const onScene = target instanceof HTMLCanvasElement;
      const panelOpen = hasTapClosablePanel(s) || sceneTapPanelOpen();
      const closes =
        ((s.docksOpen.left || s.docksOpen.right) && !inDock) ||
        (s.calendarOpen && !inCalendar) ||
        (panelOpen && onScene);
      s.pointerDown({ closes, at: event.timeStamp });
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId) || pointers.size > 0) return;
      useMapStore.getState().pointerUp(event.timeStamp);
    };

    // A finger can't be lifted where the page doesn't hear it, but the window can lose
    // focus mid-touch. Never leave a touch stuck down: the idle reset would wait for good.
    const handleBlur = () => {
      if (pointers.size === 0) return;
      pointers.clear();
      useMapStore.getState().pointerUp();
    };

    // The wheel and keys have no closing touch: they always count.
    const handleUse = (event: Event) => useMapStore.getState().claimTouch({ at: event.timeStamp });

    const options = { capture: true, passive: true };
    window.addEventListener("pointerdown", handlePointerDown, options);
    window.addEventListener("pointerup", handlePointerUp, options);
    window.addEventListener("pointercancel", handlePointerUp, options);
    window.addEventListener("wheel", handleUse, options);
    window.addEventListener("keydown", handleUse, options);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown, { capture: true });
      window.removeEventListener("pointerup", handlePointerUp, { capture: true });
      window.removeEventListener("pointercancel", handlePointerUp, { capture: true });
      window.removeEventListener("wheel", handleUse, { capture: true });
      window.removeEventListener("keydown", handleUse, { capture: true });
      window.removeEventListener("blur", handleBlur);
    };
  }, []);
}
