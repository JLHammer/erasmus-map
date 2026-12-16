import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

/** The variables the app can't start without (sanity/client.ts). */
const REQUIRED_ENV = ["VITE_SANITY_PROJECT_ID", "VITE_SANITY_DATASET"] as const;

/*
 * Stops a build that lacks one of them. Without the project ID the Sanity client
 * throws while the page loads its code, before React or the reload guard
 * (lib/reload.ts) run, so the site would be a blank page for good. A failed build
 * instead leaves Netlify's last good version live. The dev server only warns, as it
 * shows the error in the browser anyway.
 */
function checkEnv(command: "build" | "serve", mode: string) {
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  const missing = REQUIRED_ENV.filter((name) => !env[name]);
  if (missing.length === 0) return;
  const message =
    `Missing ${missing.join(" and ")}. Locally, copy frontend/.env.example to frontend/.env; ` +
    "on Netlify, they're set in netlify.toml.";
  if (command === "build") throw new Error(message);
  console.warn(message);
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  checkEnv(command, mode);
  return {
    plugins: [react()],
    define: {
      /*
       * Whether this build has the debug tools: the bug button, the debug panel with
       * the specs readout, and the scene's debug tools (ui/DebugButton.tsx,
       * ui/DebugPanel.tsx, scene/debug/).
       *
       * They're in `npm run dev`, and in the profile build (`npm run build:profile`):
       * a production build with the debug tools added, so the app can be measured on
       * the kiosk's TV at full speed (the dev server runs React's slower development
       * build). The real build (`npm run build`) leaves them out.
       *
       * A define, not a constant in a module: Vite writes the literal true or false
       * into each file, so the bundler drops the lazy imports behind a false before it
       * splits the chunks, and the debug code isn't even emitted.
       */
      __DEBUG_TOOLS__: JSON.stringify(command === "serve" || mode === "profile"),
    },
  };
});
