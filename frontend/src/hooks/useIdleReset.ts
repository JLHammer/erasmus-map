import { useEffect } from "react";

import { IDLE_RESET_DELAY_MS, idleResetAction, nextNightlyReload } from "../lib/idleReset";
import { reloadWhenReachable } from "../lib/reload";
import { useMapStore } from "./store/mapStore";
import { useSettingsStore } from "./store/settingsStore";

/** How often it looks. The reset may come up to this much after IDLE_RESET_DELAY_MS. */
const CHECK_MS = 1000;

/**
 * Runs the idle reset and the nightly reload (lib/idleReset.ts): once the screen has
 * been left alone for IDLE_RESET_DELAY_MS, it resets the view (mapStore's resetView)
 * if anything needs it, once per quiet spell, and reloads the page if the night's
 * reload is due.
 *
 * The browser checks (e2e/) pause the reset with window.__pauseIdleReset, as they
 * change the map without touching it; only builds with the debug tools listen to it.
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
      const { idleSpin, reduceMotion } = useSettingsStore.getState();
      const action = idleResetAction(s, idleSpin && !reduceMotion);
      if (action === "wait") return;
      if (action === "reset") s.resetView();
      doneFor = s.lastTouchAt;
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, []);
}
