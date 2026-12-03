/*
 * debugStore: the debug tools' state. Only in builds with the debug tools
 * (__DEBUG_TOOLS__ in vite.config.ts): nothing outside the lazily loaded debug
 * code imports it.
 *
 * Debug mode is switched with the bug button (ui/DebugButton.tsx). While it's on,
 * the debug panel (ui/DebugPanel.tsx) shows on the right-hand side, unless another
 * panel is open there (isRightSideTaken), and its switches turn each tool on and
 * off: the specs readout, the map seams, tap targets and name boxes overlays, the day
 * map's brightness and the idle reset's pause. The switches keep their state while debug mode
 * is off, until a reload. Nothing here is saved, so a reload always starts with debug
 * mode off, the map at MAP_BRIGHTNESS (lib/mapBrightness.ts) and the idle reset running.
 *
 * While the Map brightness switch is on, its slider's value goes to the globe through
 * window.__mapBrightness; off, the globe goes back to MAP_BRIGHTNESS, so the switch
 * compares the two. Reset puts the slider back to MAP_BRIGHTNESS.
 *
 * A tap on the scene closes the debug panel like the other panels, without stopping
 * the idle spin (lib/sceneTap.ts). Debug mode goes off, so the bug button brings it back.
 *
 * The latest specs from the probe (scene/debug/SpecsProbe.tsx) are kept here too, a
 * couple of times a second, for the readout.
 */

import { create } from "zustand";

import { MAP_BRIGHTNESS } from "../../lib/mapBrightness";
import { addSceneTapPanel } from "../../lib/sceneTap";
import type { DebugTool, DeviceSpecs, FrameSpecs } from "../../types/debug";
import { isRightSideTaken, useMapStore } from "./mapStore";

interface DebugState extends Record<DebugTool, boolean> {
  /** Debug mode: the debug panel and the tools switched on in it. */
  on: boolean;
  /** The latest measurements, or null before the probe's first. */
  frame: FrameSpecs | null;
  device: DeviceSpecs | null;
  /** The Map brightness slider's value, used while the mapBrightness switch is on. */
  mapBrightnessValue: number;
  /** Switches debug mode, or brings its panel back when another one has its place. */
  toggleDebug: () => void;
  toggleTool: (tool: DebugTool) => void;
  setSpecs: (specs: { frame?: FrameSpecs | null; device?: DeviceSpecs | null }) => void;
  setMapBrightnessValue: (value: number) => void;
  /** Puts the Map brightness slider back to the map's own look, MAP_BRIGHTNESS. */
  resetMapBrightnessValue: () => void;
}

export const useDebugStore = create<DebugState>()((set) => ({
  on: false,
  specs: true,
  mapSeams: false,
  tapTargets: false,
  nameBoxes: false,
  mapBrightness: false,
  pauseIdleReset: false,
  frame: null,
  device: null,
  mapBrightnessValue: MAP_BRIGHTNESS,
  toggleDebug: () =>
    set((s) => {
      const map = useMapStore.getState();
      if (!isRightSideTaken(map)) return { on: !s.on };
      map.closeRightSide();
      return { on: true };
    }),
  toggleTool: (tool) =>
    set((s) => {
      const on = !s[tool];
      if (tool === "pauseIdleReset") window.__pauseIdleReset = on;
      return { [tool]: on };
    }),
  setSpecs: (specs) => set(specs),
  setMapBrightnessValue: (value) => set({ mapBrightnessValue: value }),
  resetMapBrightnessValue: () => set({ mapBrightnessValue: MAP_BRIGHTNESS }),
}));

// The globe reads the map's brightness from here every frame (scene/Globe.tsx).
useDebugStore.subscribe((s) => {
  window.__mapBrightness = s.mapBrightness ? s.mapBrightnessValue : undefined;
});

addSceneTapPanel({
  // Shown only while nothing else has the right-hand side (ui/DebugPanel.tsx).
  isOpen: () => useDebugStore.getState().on && !isRightSideTaken(useMapStore.getState()),
  close: () => useDebugStore.setState({ on: false }),
});
