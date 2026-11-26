import { useLayoutEffect } from "react";

import { useSettingsStore } from "./store/settingsStore";

/**
 * Marks <html> with data-reduce-motion while the `reduceMotion` setting is on, for
 * the CSS that cuts transitions and animations (GlobalStyle, Slider). Code reads the
 * setting itself.
 */
export function useReduceMotionSync() {
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-reduce-motion", reduceMotion);
  }, [reduceMotion]);
}
