import { useEffect } from "react";

import { DOCK_ATTRIBUTE } from "../lib/overlay/dock";
import { sceneTapPanelOpen } from "../lib/overlay/sceneTap";
import { SKY_CALENDAR_ATTRIBUTE } from "../lib/sky/skyTime";
import { useMapStore } from "./store/mapStore";

/**
 * Counts every touch anywhere on the page as use of the screen (lastTouchAt in
 * mapStore), not only those on the map and the panels: a tap on a button, a toggle or
 * a dock too, and a key or the mouse wheel while developing. The idle reset waits on it.
 *
 * The idle spin only waits on touches on the scene itself (sceneTouchAt, noted by
 * scene/TouchControls.tsx): a button, a panel or a dock never stops it.
 *
 * Nor does a touch that closes something (mapStore's closingTouch), which is marked here
 * as it starts, before the map, the panels, the docks and the calendar hear of it: a
 * touch anywhere outside the docks or the sky calendar while one is open, and a touch
 * on the scene while the information, settings, accessibility, credits or debug panel
 * is open (a tap there closes them: scene/BackgroundTap.tsx). Closing something doesn't
 * stop the spin; the next touch does.
 *
 * Listens in the capture phase, so a handler that stops the event still counts. It's
 * added when the app starts, so on the window it hears a touch before an open dock's or
 * the calendar's own listener (ui/Dock.tsx, ui/SkyCalendar.tsx) closes it.
 */
export function useTouchTracking() {
  useEffect(() => {
    const note = (event: Event) => {
      const s = useMapStore.getState();
      const target = event.target instanceof Element ? event.target : null;
      if (event.type === "pointerdown") {
        const inDock = target?.closest(`[${DOCK_ATTRIBUTE}]`) != null;
        const inCalendar = target?.closest(`[${SKY_CALENDAR_ATTRIBUTE}]`) != null;
        const onScene = target instanceof HTMLCanvasElement;
        const panelOpen =
          s.infoOpen ||
          s.settingsOpen ||
          s.accessibilityOpen ||
          s.creditsOpen ||
          sceneTapPanelOpen();
        s.beginTouch(
          ((s.docksOpen.left || s.docksOpen.right) && !inDock) ||
            (s.calendarOpen && !inCalendar) ||
            (panelOpen && onScene),
        );
      }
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
