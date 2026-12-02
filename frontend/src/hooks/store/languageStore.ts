/*
 * languageStore: which language the screen shows, Danish or English.
 *
 * Its own store, not a field in mapStore: the map store changes on every camera
 * frame, and persist saves after every change, so saving the map store would write
 * to the browser's storage about 60 times a second. This store only changes when
 * someone taps the DA/EN toggle.
 *
 * The choice is saved in localStorage, so a reload keeps it. The idle reset doesn't
 * touch it (see REQUIREMENTS.md). Reading localStorage is synchronous, so the first
 * render already has the saved language and English never flashes Danish first.
 */

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { DEFAULT_LANGUAGE, isLanguage, LANGUAGES, type Language } from "../../sanity/languages";

/** The localStorage key. */
export const LANGUAGE_STORAGE_KEY = "erasmus-map-language";

interface LanguageState {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Danish to English and back: the DA/EN toggle. */
  toggleLanguage: () => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: DEFAULT_LANGUAGE,
      setLanguage: (language) => set({ language }),
      toggleLanguage: () =>
        set((s) => ({ language: LANGUAGES.find((l) => l !== s.language) ?? DEFAULT_LANGUAGE })),
    }),
    {
      name: LANGUAGE_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ language: s.language }),
      // A saved value that isn't a language we have (edited by hand, or a language
      // removed later) falls back to the default instead of breaking the queries.
      merge: (saved, current) => {
        const language = (saved as Partial<LanguageState> | undefined)?.language;
        return isLanguage(language) ? { ...current, language } : current;
      },
    },
  ),
);
