import { useEffect } from "react";

import { DOCK_ATTRIBUTE } from "../lib/dock";
import { SPIN_IGNORE_ATTRIBUTE } from "../lib/idleSpin";
import { SKY_CALENDAR_ATTRIBUTE } from "../lib/skyTime";
import { useMapStore } from "./store/mapStore";

/**
 * Counts every touch anywhere on the page as use of the screen (lastTouchAt in
 * mapStore), not only those on the map and the panels: a tap on a button or the dock
 * too, and a key or the mouse wheel while developing. The idle spin waits on it.
 *
 * Touches on the docks and their icons (ui/Dock.tsx, ui/DockButton.tsx) don't count:
 * their switches work on their own, so e.g. showing the borders doesn't stop the spin,
 * and switching the spin on doesn't cancel itself. Nor do touches on the toggles
 * (ui/Toggle.tsx): the language has nothing to do with the globe, and a switch between 2D
 * and 3D is noted by ViewToggle instead, so the globe keeps turning until the visitor has
 * let go on the other side.
 *
 * Nor does the touch that closes the docks or the sky calendar, a touch anywhere
 * outside them while one is open (mapStore's closingTouch): folding them away doesn't
 * stop the spin, the next touch does. Each touch is marked here as it starts, before
 * the map, the panels, the docks and the calendar hear of it.
 *
 * Listens in the capture phase, so a handler that stops the event still counts. It's
 * added when the app starts, so on the window it hears a touch before an open dock's or
 * the calendar's own listener (ui/Dock.tsx, ui/SkyCalendar.tsx) closes it.
 */
export function useTouchTracking() {
  useEffect(() => {
    const ignored = `[${DOCK_ATTRIBUTE}], [${SPIN_IGNORE_ATTRIBUTE}]`;
    const note = (event: Event) => {
      const s = useMapStore.getState();
      const target = event.target instanceof Element ? event.target : null;
      if (event.type === "pointerdown") {
        const inDock = target?.closest(`[${DOCK_ATTRIBUTE}]`) != null;
        const inCalendar = target?.closest(`[${SKY_CALENDAR_ATTRIBUTE}]`) != null;
        s.beginTouch(
          ((s.docksOpen.left || s.docksOpen.right) && !inDock) || (s.calendarOpen && !inCalendar),
        );
      }
      if (target?.closest(ignored)) return;
      // The wheel and keys have no closing touch: they always count.
      if (event.type === "wheel" || event.type === "keydown") s.claimTouch(event.timeStamp);
      else s.noteTouch(event.timeStamp);
    };
    const events = ["pointerdown", "pointerup", "wheel", "keydown"] as const;
    for (const type of events)
      window.addEventListener(type, note, { capture: true, passive: true });
    return () => {
      for (const type of events) window.removeEventListener(type, note, { capture: true });
    };
  }, []);
}
