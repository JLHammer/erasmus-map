# Erasmus+ World Map – Frontend

The React app for the Erasmus+ World Map. See the [root README](../README.md) for the project overview, setup, deployment and packages.

## Scripts

| Command           | What it does                                                   |
| ----------------- | -------------------------------------------------------------- |
| `npm run dev`     | Starts the Vite dev server with HMR at `http://localhost:5173` |
| `npm run build`   | Type-checks and builds for production into `dist/`             |
| `npm run preview` | Serves the production build locally                            |
| `npm run test`    | Runs the unit tests with Vitest                                |
| `npm run lint`    | Lints the code with Oxlint                                     |

## Environment variables

Copy `.env.example` to `.env` and fill in:

| Variable                 | Value                                 |
| ------------------------ | ------------------------------------- |
| `VITE_SANITY_PROJECT_ID` | The Sanity project ID                 |
| `VITE_SANITY_DATASET`    | The Sanity dataset, e.g. `production` |
