# Frontend

The React app shown on the touchscreen: a 3D globe that unfolds into a flat map, with the Erasmus+ activities as pins. Built with Vite, React Three Fiber and styled-components, with content from Sanity. See the [root README](../README.md) for the project overview, setup (including the `.env`), deployment and packages.

## Scripts

| Script                    | What it does                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------- |
| `npm run dev`             | Starts the dev server on localhost:5173                                                  |
| `npm run build`           | Type-checks everything (`tsc -b`) and builds to `dist/`                                  |
| `npm run preview`         | Serves the build                                                                         |
| `npm run build:profile`   | Builds for production with the debug tools added, to `dist-profile/` (see below)         |
| `npm run preview:profile` | Serves the profile build on the local network (`--host`), so the TV can open it          |
| `npm run lint`            | Lints with oxlint                                                                        |
| `npm test`                | Runs the unit tests (Vitest), and the component and hook tests in jsdom                  |
| `npm run e2e`             | Runs every browser check in `e2e/` and prints a pass/fail table (below)                  |
| `npm run e2e:<name>`      | Runs one browser check from `e2e/` against the dev server (see `package.json`)           |
| `npm run perf`            | Measures frame times in a real browser and compares them with the last saved run (below) |

## Browser checks

Each script in `e2e/` drives Chrome through the app on the real graphics card and checks what it sees with `check` and `checkThat` (`e2e/common.ts`). A failed check prints a ✗, and the script ends with `CHECKS: n passed, m failed` and exits non-zero. `npm run e2e` runs them all one after another (or only the ones named: `npm run e2e -- dock pins`), starts the dev server if it isn't running, saves each script's output to `e2e/shots/<name>/output.log` and prints a table of the results.

They expect the app on port 5173. Don't edit `src/` while they run: Vite reloads the page and the running check fails.

## Debug tools

`npm run dev` and the profile build have debug tools; the real build (`npm run build`) leaves them out entirely (`__DEBUG_TOOLS__` in `vite.config.ts`).

A round bug button, just left of the accessibility button in the bottom-right corner, switches debug mode on and off. Debug mode shows the debug panel on the right-hand side. It steps aside while the settings, the accessibility panel, the information or an expanded location is open there, and the bug button closes those to bring it back. Below its heading is a switch for each tool:

- **Specs** (on by default): how the app runs on this screen. Frame rate, frame time (average and worst), slow frames, CPU and GPU time per frame, draw calls, triangles, lines and points, the geometries, textures and shaders held on the GPU, JS memory, the canvas size, the screen, the graphics card and its largest texture, CPU cores and RAM, and how long the page has been open.
- **Map seams**: where the globe is cut open and where the map image wraps round (full lines), and the meridian opposite each (dashed), each named on the map.
- **Tap targets**: each pin's and cluster's hit area as a see-through disc, darker where two overlap and compete for the same tap.
- **Name boxes**: how the names on the map were placed this frame. Amber is space kept free for a panel or control, white for a pin or cluster, green a name that got its place, red a name that had no room and fades out.
- **Pause idle reset**: stops the idle reset (not the nightly reload) while you work on the map.

Each overlay that's on gets a legend in the panel. Nothing is saved: a reload starts with debug mode off and the idle reset running.

### Measuring the TV

The dev server runs React's slower development build, so to see how the kiosk's TV really copes, run `npm run build:profile` and then `npm run preview:profile`, and open the printed network address (e.g. `http://192.168.1.20:4173`) on the TV. That origin must be in the Sanity project's CORS origins, or the map shows no data. Then read the specs in the debug panel.

## Performance check

`npm run perf` is a development tool and never part of the app. It builds the app as it's deployed, serves it to its own headless Chrome on the real graphics card, and measures fixed scenes at 1080p and 4K, then 1080p with each layer switched off in turn. It compares the result with the last run saved for the same device in `e2e/benchmarks/`. The frame rate limit is off, so use it to compare versions of the app, and the specs readout to check the kiosk itself.

It refuses to start while other programs use the graphics card or processor (Windows only), so close the map's tabs first. It needs Google Chrome and a `.env`. The flags (`--save`, `--quick`, `--device=…`, `--force`, `--high-gpu`) are explained at the top of [`e2e/perf.ts`](e2e/perf.ts).

## Folders in `src/`

| Folder    | What goes there                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/`    | Plain logic with no React: maths, geometry, timing, settings, grouped by topic (see below). Each file has its tests next to it (`*.test.ts`). |
| `hooks/`  | React hooks. `hooks/store/` holds the Zustand stores and the hooks that read only them; `hooks/queries/` the React Query hooks.               |
| `scene/`  | What's drawn in the 3D canvas (React Three Fiber). `effects/` for the sky, `shaders/` for GLSL, `debug/` for the debug overlays.              |
| `ui/`     | The HTML controls and panels over the map.                                                                                                    |
| `styles/` | The theme, the global styles and shared styled-components snippets.                                                                           |
| `i18n/`   | The Danish and English text.                                                                                                                  |
| `sanity/` | The Sanity client, the GROQ queries (`groq/`) and the types Sanity TypeGen generates (`sanity.types.ts`).                                     |
| `types/`  | Types that several parts of the app share (see below).                                                                                        |

`lib/` is grouped by topic. A new file goes in the folder its topic belongs to, and only in the root if several topics use it:

| Folder         | Topic                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `lib/sky/`     | The sun, the moon, the stars and the sky's time                                                 |
| `lib/map/`     | The globe and flat map's surface: projection, lines, layers, the morph, the scale               |
| `lib/markers/` | The places on the map: locations, clusters, pins, names, arcs                                   |
| `lib/camera/`  | Moving the view: zoom, touch gestures, the 2D/3D switch, the idle spin                          |
| `lib/overlay/` | The HTML panels and docks: placement, settings, the news drawer, the idle reset                 |
| `lib/content/` | Sanity content as text and dates                                                                |
| `lib/`         | Shared by several topics: easing, reduced motion, the specs readout, the reload, debug overlays |

`types/` imports only from other files in `types/` and from packages. `lib/` never imports from `scene/`, `ui/` or `hooks/`: it takes the state it needs as arguments and returns what to change, and the caller writes it to the store.

Every colour is in `styles/theme.ts`, with the sizes that set the look: text, icons, corners, blur and the buttons. Layout (margins, gaps, where the docks and panels go) is in `lib/overlay/placement.ts`. Padding that only one component uses may stay in that component's styles.

## Where a type goes

TypeScript itself has no rule for this, so these are the project's:

1. **A type used by two or more modules goes in `types/`**, in the file for its subject (`map.ts`, `geo.ts`, `settings.ts` …). These are the app's shared shapes, like `LatLng`, `CameraState` and `MapMarkerItem`.
2. **A type only one module uses lives in that module.** Export it from there if its callers or tests need to name it, e.g. `ClusterIndex` in `lib/markers/clusters.ts`.
3. **A type worked out from a value stays next to that value**, e.g. `SettingKey` from `SETTINGS` in `lib/overlay/settings.ts`, `Theme` in `styles/theme.ts` and `Language` in `sanity/languages.ts`. The query result types (`Activity`, `NewsItem`) come from `sanity.types.ts`: never write them out by hand.
4. **A component's props stay in the component's file**, unexported unless another file needs them.

And how to write them:

- Use `interface` for object shapes and `type` for unions, tuples and types built from others, as the TypeScript handbook suggests. Extend with `interface X extends Y` rather than `type X = Y & { … }`.
- Build a type from the one it's part of with `Pick`, `Omit` or an indexed access, rather than copying its fields, so it can't drift.
- Prefer narrowing (type guards, `in`, checks for `null`) to `as`. Keep `as` for data from outside the app (parsed JSON, three.js's loosely typed objects) and say why in a comment.
- Globals (`window.__…`, `import.meta.env`) are declared in `src/env.d.ts`.

The compiler runs with `strict`, `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`.
