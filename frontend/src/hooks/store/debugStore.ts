/*
 * debugStore: whether debug mode is on, which shows the debug overlays in the scene
 * (scene/debug/). Switched by the "Debug mode" button next to the DA/EN slider.
 *
 * Its own store so that turning it on doesn't touch the map's state. Not saved: a
 * reload always starts with debug mode off, so the public screen can't get stuck in it.
 */

import { create } from "zustand";

interface DebugState {
  debug: boolean;
  toggleDebug: () => void;
}

export const useDebugStore = create<DebugState>()((set) => ({
  debug: false,
  toggleDebug: () => set((s) => ({ debug: !s.debug })),
}));
