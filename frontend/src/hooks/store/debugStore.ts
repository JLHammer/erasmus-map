/*
 * debugStore: the debug tools' state. Only in builds with the debug tools
 * (__DEBUG_TOOLS__ in vite.config.ts): nothing outside the lazily loaded debug
 * code imports it.
 *
 * Debug mode is switched with the bug button (ui/DebugButton.tsx). While it's on,
 * the debug panel (ui/DebugPanel.tsx) shows, and its switches turn each tool on and
 * off: the specs readout and the antimeridian overlay. The switches keep their
 * state while debug mode is off, until a reload. Nothing here is saved, so a reload
 * always starts with debug mode off.
 *
 * The latest specs from the probe (scene/debug/SpecsProbe.tsx) are kept here too, a
 * couple of times a second, for the readout.
 */

import { create } from "zustand";

import type { DeviceSpecs, FrameSpecs } from "../../types/debug";

/** The tools the debug panel switches on and off. */
export type DebugTool = "specs" | "antimeridian";

interface DebugState extends Record<DebugTool, boolean> {
  /** Debug mode: the debug panel and the tools switched on in it. */
  on: boolean;
  /** The latest measurements, or null before the probe's first. */
  frame: FrameSpecs | null;
  device: DeviceSpecs | null;
  toggleDebug: () => void;
  toggleTool: (tool: DebugTool) => void;
  setSpecs: (specs: { frame?: FrameSpecs | null; device?: DeviceSpecs | null }) => void;
}

export const useDebugStore = create<DebugState>()((set) => ({
  on: false,
  specs: true,
  antimeridian: false,
  frame: null,
  device: null,
  toggleDebug: () => set((s) => ({ on: !s.on })),
  toggleTool: (tool) => set((s) => ({ [tool]: !s[tool] })),
  setSpecs: (specs) => set(specs),
}));
