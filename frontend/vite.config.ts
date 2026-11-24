import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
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
}));
