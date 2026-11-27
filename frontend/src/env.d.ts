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
  /** Set by the browser checks (e2e/) to hold off the idle reset (hooks/useIdleReset.ts). */
  __pauseIdleReset?: boolean;
}
