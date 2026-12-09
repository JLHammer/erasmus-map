import { useEffect } from "react";

import { IDLE_RESET_DELAY_MS, idleResetAction, nextNightlyReload } from "../lib/overlay/idleReset";
import { reloadWhenReachable } from "../lib/reload";
import { useMapStore } from "./store/mapStore";
import { useSettingsStore } from "./store/settingsStore";

/** How often it looks. The reset may come up to this much after IDLE_RESET_DELAY_MS. */
const CHECK_MS = 1000;

/**
 * Runs the idle reset and the nightly reload (lib/overlay/idleReset.ts): once the screen has
 * been left alone for IDLE_RESET_DELAY_MS, it resets the panels and the view
 * (mapStore's resetView) and switches the idle spin back on, if anything needs it,
 * once per quiet spell, and reloads the page if the night's reload is due.
 *
 * window.__pauseIdleReset pauses the reset (not the nightly reload): the debug panel's
 * switch, and the browser checks (e2e/), which change the map without touching it.
 * Only builds with the debug tools listen to it, so in production the reset is always on.
 */
export function useIdleReset() {
  useEffect(() => {
    // The lastTouchAt the reset has already been done (or found not needed) for.
    let doneFor: number | null = null;
    const reloadAt = nextNightlyReload(new Date()).getTime();
    let reloading = false;

    const timer = setInterval(() => {
      const s = useMapStore.getState();
      if (s.isTouching || performance.now() - s.lastTouchAt < IDLE_RESET_DELAY_MS) return;

      if (Date.now() >= reloadAt && !reloading) {
        reloading = true;
        // If the server doesn't answer, it tries again on a later look.
        void reloadWhenReachable().then((reloaded) => {
          reloading = reloaded;
        });
        return;
      }

      if (__DEBUG_TOOLS__ && window.__pauseIdleReset) return;
      if (doneFor === s.lastTouchAt) return;
      const settings = useSettingsStore.getState();
      const action = idleResetAction(s, settings.idleSpin);
      if (action === "wait") return;
      if (action === "reset") {
        s.resetView();
        // Here, not in resetView: a setting, which the map store doesn't know about.
        // Reduced motion still keeps the globe still (lib/camera/idleSpin.ts).
        if (!settings.idleSpin) settings.setSetting("idleSpin", true);
      }
      doneFor = s.lastTouchAt;
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, []);
}
