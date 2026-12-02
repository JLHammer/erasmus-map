interface ImportMetaEnv {
  readonly VITE_SANITY_PROJECT_ID: string;
  readonly VITE_SANITY_DATASET: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Whether this build has the debug tools. Set in vite.config.ts. */
declare const __DEBUG_TOOLS__: boolean;

interface Window {
  /**
   * Holds off the idle reset (hooks/useIdleReset.ts): set by the debug panel's switch and
   * by the browser checks (e2e/). Only builds with the debug tools listen to it.
   */
  __pauseIdleReset?: boolean;
  /**
   * Set by the name boxes debug overlay (scene/debug/NameBoxes.tsx) while it's on, and
   * filled every frame by the names on the map (scene/Labels.tsx) with the boxes they
   * were placed around. Only builds with the debug tools fill it.
   */
  __nameBoxes?: import("./types/debug").NameBox[];
}
