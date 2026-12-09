/*
 * settingsStore: the current value of every setting in lib/overlay/settings.ts, changed from
 * the settings panel (ui/SettingsPanel.tsx).
 *
 * Its own store, like languageStore: persist saves on every change, and the map
 * store changes every frame. The settings marked `saved` are kept in localStorage,
 * so a tuned screen stays tuned over a reload (the scene reloads the page if the
 * graphics card drops it, see ReloadOnContextLoss). Any others start from their
 * defaults on every load. The idle reset touches one setting only: it switches the
 * idle spin back on (hooks/useIdleReset.ts). The rest is the setup, not the view.
 *
 * Read one setting with the hook, e.g. useSettingsStore((s) => s.graticule), or inside
 * useFrame with useSettingsStore.getState().
 */

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { systemReducesMotion } from "../../lib/motion";
import {
  defaultSettings,
  savedSettings,
  settingsToSave,
  type SettingKey,
  type Settings,
} from "../../lib/overlay/settings";

/** The localStorage key. */
export const SETTINGS_STORAGE_KEY = "erasmus-map-settings";

/**
 * Raise it when a saved setting changes meaning (not when one is added or removed:
 * savedSettings already skips what doesn't fit). A save with another version is dropped.
 */
export const SETTINGS_VERSION = 1;

/** Read once at start-up, so "Reset to defaults" and what's saved agree on it. */
const SYSTEM_REDUCES_MOTION = systemReducesMotion();

interface SettingsActions {
  setSetting: <K extends SettingKey>(key: K, value: Settings[K]) => void;
  /** Every setting back to its default, saved ones included. */
  resetSettings: () => void;
}

export type SettingsState = Settings & SettingsActions;

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings(SYSTEM_REDUCES_MOTION),
      setSetting: (key, value) => set({ [key]: value } as Partial<Settings>),
      resetSettings: () => set(defaultSettings(SYSTEM_REDUCES_MOTION)),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: SETTINGS_VERSION,
      storage: createJSONStorage(() => localStorage),
      // A save from another version is dropped quietly, so every setting starts at its default.
      migrate: () => ({}),
      partialize: (s) => settingsToSave(s, SYSTEM_REDUCES_MOTION),
      merge: (saved, current) => ({ ...current, ...savedSettings(saved) }),
    },
  ),
);
