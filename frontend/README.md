# Erasmus+ World Map – Frontend

The React app for the Erasmus+ World Map. See the [root README](../README.md) for the project overview, setup, deployment and packages.

## Scripts

| Command                   | What it does                                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Starts the Vite dev server with HMR at `http://localhost:5173`                                        |
| `npm run build`           | Type-checks and builds for production into `dist/`                                                    |
| `npm run preview`         | Serves the production build locally                                                                   |
| `npm run build:profile`   | Builds for production with the debug tools into `dist-profile/`, to measure the app on the kiosk's TV |
| `npm run preview:profile` | Serves the profile build on the local network (`--host`), so the TV can open it                       |
| `npm run test`            | Runs the unit tests with Vitest                                                                       |
| `npm run lint`            | Lints the code with Oxlint                                                                            |

## Debug tools

In `npm run dev` and the profile build, a bug button sits next to the accessibility button. It switches debug mode on and off. Debug mode shows a panel on the right-hand side (it steps aside while the settings, the information or a location is open) with a switch for each tool: the **specs** readout (frame rate, frame time, slow frames, CPU and GPU time per frame, draw calls, what's on the GPU, memory, canvas size and the screen and graphics card) and the **map seams** overlay (where the globe is cut open and where the map image wraps round, with the meridian opposite each, all named on the map). The real build (`npm run build`) leaves all of it out (`__DEBUG_TOOLS__` in `vite.config.ts`).

To measure the TV, run `npm run build:profile` and `npm run preview:profile`, then open the printed network address on the TV. Its origin (e.g. `http://192.168.1.20:4173`) must be in the Sanity project's CORS origins, or the map shows no data. The dev server works too, but React's development build is slower, so its numbers are worse than the real thing.

## Environment variables

Copy `.env.example` to `.env` and fill in:

| Variable                 | Value                                 |
| ------------------------ | ------------------------------------- |
| `VITE_SANITY_PROJECT_ID` | The Sanity project ID                 |
| `VITE_SANITY_DATASET`    | The Sanity dataset, e.g. `production` |
