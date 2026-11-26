/*
 * debugStore: the debug tools' state. Only in builds with the debug tools
 * (__DEBUG_TOOLS__ in vite.config.ts): nothing outside the lazily loaded debug
 * code imports it.
 *
 * Debug mode is switched with the bug button (ui/DebugButton.tsx). While it's on,
 * the debug panel (ui/DebugPanel.tsx) shows on the right-hand side, unless another
 * panel is open there (isRightSideTaken), and its switches turn each tool on and
 * off: the specs readout and the map seams overlay. The switches keep their
 * state while debug mode is off, until a reload. Nothing here is saved, so a reload
 * always starts with debug mode off.
 *
 * The latest specs from the probe (scene/debug/SpecsProbe.tsx) are kept here too, a
 * couple of times a second, for the readout.
 */

import { create } from "zustand";

import type { DeviceSpecs, FrameSpecs } from "../../types/debug";
import { useMapStore } from "./mapStore";

/** The tools the debug panel switches on and off. */
export type DebugTool = "specs" | "mapSeams";

interface DebugState extends Record<DebugTool, boolean> {
  /** Debug mode: the debug panel and the tools switched on in it. */
  on: boolean;
  /** The latest measurements, or null before the probe's first. */
  frame: FrameSpecs | null;
  device: DeviceSpecs | null;
  /** Switches debug mode, or brings its panel back when another one has its place. */
  toggleDebug: () => void;
  toggleTool: (tool: DebugTool) => void;
  setSpecs: (specs: { frame?: FrameSpecs | null; device?: DeviceSpecs | null }) => void;
}

type MapState = ReturnType<typeof useMapStore.getState>;

/**
 * Whether another panel has the right-hand side: the settings, the information or an
 * activity's info box. Any expanded location counts, as whether one shows its info box
 * depends on its activities (see ui/InfoBox.tsx). The production panels don't know about debug
 * mode, so the debug panel steps aside for them, with its tools left on.
 */
export const isRightSideTaken = (s: MapState) =>
  s.settingsOpen || s.accessibilityOpen || s.infoOpen || s.expandedLocationIds.length > 0;

function clearRightSide() {
  const s = useMapStore.getState();
  if (s.settingsOpen) s.setSettingsOpen(false);
  if (s.accessibilityOpen) s.setAccessibilityOpen(false);
  if (s.infoOpen) s.setInfoOpen(false);
  if (s.expandedLocationIds.length > 0) s.expandLocation(null);
}

export const useDebugStore = create<DebugState>()((set) => ({
  on: false,
  specs: true,
  mapSeams: false,
  frame: null,
  device: null,
  toggleDebug: () =>
    set((s) => {
      if (!isRightSideTaken(useMapStore.getState())) return { on: !s.on };
      clearRightSide();
      return { on: true };
    }),
  toggleTool: (tool) => set((s) => ({ [tool]: !s[tool] })),
  setSpecs: (specs) => set(specs),
}));
