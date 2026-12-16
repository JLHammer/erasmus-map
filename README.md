# Erasmus+ World Map

[![CI](https://github.com/JLHammer/erasmus-map/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/JLHammer/erasmus-map/actions/workflows/ci.yml)

An interactive world map for the Globalisation Department at Techcollege, built to run on a touchscreen. It shows the school's current Erasmus+ activities at their real locations, on either a 3D globe or a flat 2D map. Tapping an activity opens an activity panel with details. All content (activities, news, office info) comes from Sanity CMS.

## Repository structure

| Folder                  | Contents                                        |
| ----------------------- | ----------------------------------------------- |
| [`frontend/`](frontend) | The React app shown on the touchscreen          |
| [`studio/`](studio)     | Sanity Studio, where editors manage the content |

## Prerequisites

- Node.js 26 (the version Netlify builds with)
- Access to the Sanity project

## Getting started

### Frontend

1. Install dependencies:

   ```sh
   cd frontend
   npm install
   ```

2. Copy `.env.example` to `.env`. It already holds the Sanity project details and points at the demo content:

   ```sh
   VITE_SANITY_PROJECT_ID=bzdy5w94
   VITE_SANITY_DATASET=demo
   ```

   The `demo` dataset is filled by running `npm run seed:demo` in `studio/` (see [`studio/README.md`](studio/README.md)). The live site uses it too for now (`VITE_SANITY_DATASET` in [`netlify.toml`](netlify.toml)), as `production` holds no activities yet. Once real Erasmus+ activities are entered in `production`, set both to `production`.

3. Allow the app to fetch from Sanity: in [sanity.io/manage](https://www.sanity.io/manage), open the project, go to **API → CORS origins** and add `http://localhost:5173`. The live site, `https://erasmus-plus-jlhammer.netlify.app`, is already there (without credentials). Without this, the browser blocks all requests to Sanity.

4. Start the dev server:

   ```sh
   npm run dev
   ```

### Studio

```sh
cd studio
npm install
npm run dev
```

The Studio runs at `http://localhost:3333`.

### Formatting

Formatting is set up once for the whole repo, at the root: [Prettier](https://prettier.io/) with the config in [`.prettierrc.json`](.prettierrc.json). The [`@ianvs/prettier-plugin-sort-imports`](https://github.com/IanVS/prettier-plugin-sort-imports) plugin also sorts imports: Node built-ins, then React and other packages, then the project's own files (each group A–Z, and the names inside `{ }` too).

```sh
npm install        # in the repo root, once
npm run format     # formats frontend/, studio/ and the root files
```

See [`frontend/README.md`](frontend/README.md) and [`studio/README.md`](studio/README.md) for each app's scripts.

### Checks

`npm run check` in the repo root runs every check, stopping at the first one that fails:

| Script           | What it checks                                                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `check:format`   | Prettier formatting of the whole repo                                                                                             |
| `check:frontend` | Lint, the unit tests, then the type check and production build (`npm run build`)                                                  |
| `check:studio`   | Lint, the type check, then the Studio build                                                                                       |
| `check:typegen`  | Runs `npm run typegen` in `studio/` and fails if `frontend/src/sanity/sanity.types.ts` changed (then commit the regenerated file) |

[GitHub Actions](.github/workflows/ci.yml) runs the same scripts on every push and pull request to `main` and `develop`, as three jobs side by side (format, frontend, studio). It only reads the repo: it doesn't deploy (Netlify builds on its own) and needs no secrets. The browser checks in `frontend/e2e/` aren't part of it, as they need a real graphics card.

## Deployment

- **Frontend:** deployed to Netlify at [erasmus-plus-jlhammer.netlify.app](https://erasmus-plus-jlhammer.netlify.app), built from `main` on every push. [`netlify.toml`](netlify.toml) tells Netlify to build only `frontend/` and holds both `VITE_SANITY_*` variables, so nothing needs setting in the Netlify dashboard. The build stops if either is missing, which leaves the last good version live.
- **Releases:** work happens on `develop`. A release moves `main` forward to match it (same commits, no merge commit) and tags it, e.g. `v1.0`.
- **Studio:** deployed separately with `npm run deploy` in `studio/`.

## Packages

### Repo root

| Package                               | Used for                         |
| ------------------------------------- | -------------------------------- |
| `prettier`                            | Formatting for the whole repo    |
| `@ianvs/prettier-plugin-sort-imports` | Sorts imports when Prettier runs |

### Frontend and Studio

| Package               | Used for                                                                                                                           |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `react` / `react-dom` | UI framework for the app and the Studio                                                                                            |
| `typescript`          | Static typing across the codebase                                                                                                  |
| `styled-components`   | Styling. In the frontend it styles the overlay UI (activity panel, news panel, view toggle) and theme. The Studio needs it to run. |
| `oxlint`              | Linting, with a `.oxlintrc.json` in each folder                                                                                    |

Both folders use identical versions of these.

### Frontend (`frontend/`)

| Package                          | Used for                                                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `vite` + `@vitejs/plugin-react`  | Dev server with HMR and production bundler                                                            |
| `three`                          | 3D rendering engine for the map scene                                                                 |
| `@react-three/fiber`             | React Three Fiber (R3F): React renderer for Three.js, so the scene is built from React components     |
| `@react-three/drei`              | R3F helpers: `useTexture` for the Earth and moon textures, `<Html>` for the chips and activity panel  |
| `@use-gesture/react`             | Touch and pointer gestures (drag, pinch, tap) for the custom map controls                             |
| `zustand`                        | Global state store for the map (view mode, selection, camera state)                                   |
| `@sanity/client`                 | Fetching content from the Sanity CMS                                                                  |
| `groq`                           | Writing GROQ queries for Sanity content                                                               |
| `@sanity/image-url`              | Building image URLs from Sanity image assets                                                          |
| `@portabletext/react`            | Rendering Sanity's rich text (Portable Text), e.g. an activity's description in the activity panel    |
| `@tanstack/react-query`          | Fetching and caching Sanity data, with periodic refetching                                            |
| `@tanstack/react-query-devtools` | Inspecting the query cache during development (left out of production builds)                         |
| `supercluster`                   | Grouping location pins that are close together into clusters, based on zoom level                     |
| `lucide-react`                   | Icons for the round buttons, panels and dock (info, news, settings, close, back, 2D/3D, map switches) |
| `motion`                         | Springs for the dock's magnifying icons, the dock unfolding and folding, and the dock buttons' fade   |
| `vitest`                         | Unit tests (e.g. `lib/*.test.ts`, `hooks/store/*.test.ts`)                                            |

### Studio (`studio/`)

| Package                                 | Used for                                                             |
| --------------------------------------- | -------------------------------------------------------------------- |
| `sanity`                                | Sanity Studio, where editors manage activities, news and office info |
| `@sanity/vision`                        | GROQ query playground inside the Studio for testing queries          |
| `@sanity/icons`                         | Icons for the document types in the Studio's sidebar                 |
| `sanity-plugin-internationalized-array` | Danish/English translated fields                                     |
| `@sanity/language-filter`               | Not switched on yet: lets editors hide languages they don't edit     |

## Credits

The app shows these credits too, in the credits panel behind the © button in the bottom-left corner. Its text is `developedBy`, `developerRole` and `creditItems` in [`frontend/src/i18n/strings.ts`](frontend/src/i18n/strings.ts): keep it in step with this table.

| Asset                                            | File                                                          | Source                                                                                                                                                                                                                                                       | Licence                                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Earth day map (8K, 8192 × 4096)                  | `frontend/public/textures/earth_day.jpg`                      | [Solar System Scope – Textures](https://www.solarsystemscope.com/textures/) (based on NASA data)                                                                                                                                                             | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                             |
| Earth night map (8K, 8192 × 4096)                | `frontend/public/textures/earth_night.jpg`                    | [Solar System Scope – Textures](https://www.solarsystemscope.com/textures/) (based on NASA data)                                                                                                                                                             | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                             |
| Moon map (scaled to 1024 × 512)                  | `frontend/public/textures/moon.jpg`                           | [Solar System Scope – Textures](https://www.solarsystemscope.com/textures/) (based on NASA data)                                                                                                                                                             | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                             |
| Earth height, roughness and clouds (4096 × 2048) | `frontend/public/textures/earth_bump_roughness_clouds.jpg`    | [Solar System Scope – Textures](https://www.solarsystemscope.com/textures/) (based on NASA data), resized and merged into one picture by the [three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets)                      | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                             |
| Favicon (globe)                                  | `frontend/public/favicon.*`, `apple-touch-icon.png`           | Rendered from the Earth day map above                                                                                                                                                                                                                        | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                             |
| Coastlines (1:50m)                               | `frontend/public/geo/coastlines*.json`                        | [Natural Earth](https://www.naturalearthdata.com/) `ne_50m_coastline`                                                                                                                                                                                        | Public domain                                                                                         |
| Country borders (1:50m)                          | `frontend/public/geo/borders*.json`                           | [Natural Earth](https://www.naturalearthdata.com/) `ne_50m_admin_0_boundary_lines_land`                                                                                                                                                                      | Public domain                                                                                         |
| Country label points (1:50m)                     | `frontend/public/geo/country-labels.json`                     | [Natural Earth](https://www.naturalearthdata.com/) `ne_50m_admin_0_countries`                                                                                                                                                                                | Public domain                                                                                         |
| Danish country names (16 of them)                | `frontend/src/i18n/countryNames.ts`                           | [Statistics Denmark – country list](https://www.dst.dk/da/Statistik/dokumentation/nomenklaturer/lande-iso). The other names come from the browser's `Intl.DisplayNames`                                                                                      | [Free to use with the source named](https://www.dst.dk/en/Statistik/brug-statistikken/kildeangivelse) |
| Stars (to magnitude 5.5)                         | `frontend/public/sky/stars.json`                              | [Yale Bright Star Catalogue](http://tdc-www.harvard.edu/catalogs/bsc5.html), 5th edition                                                                                                                                                                     | Public domain                                                                                         |
| Where the sun and the moon are                   | `frontend/src/lib/sky/sun.ts`, `frontend/src/lib/sky/moon.ts` | Formulas: the U.S. Naval Observatory's [Approximate Solar Coordinates](https://aa.usno.navy.mil/faq/sun_approx) for the sun, Jean Meeus' _Astronomical Algorithms_ (2nd ed.) for the moon and the sidereal time. The sun is drawn in a shader, not a picture | Formulas, not covered by copyright                                                                    |

The stars are converted by `frontend/scripts/build-stars.ts`, the coastlines and borders by `frontend/scripts/build-geo-lines.ts`, and the country label points by `frontend/scripts/build-country-labels.ts` (how to run each is at the top of the script). The label points hold only each country's code, label position and zoom level: the names come from the browser's `Intl.DisplayNames`, in Danish or English, except two shortened English ones and 16 Danish ones from [Statistics Denmark's country list](https://www.dst.dk/da/Statistik/dokumentation/nomenklaturer/lande-iso) (`frontend/src/i18n/countryNames.ts`).

The Natural Earth files are the GeoJSON versions from [natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) (release v5.1.2), slimmed down for the map: coordinates rounded to 4 decimals (about 11 m) and properties removed, except each border's type (`FEATURECLA`), which tells disputed borders from settled ones. Each also comes simplified (`coastlines-low.json`, `borders-low.json`), for every zoom but the closest: no line strays more than 2.5 km from the full one, which is under a pixel where it shows. The country label points are rounded to 2 decimals. Which borders the map shows follows Denmark's position first, then the EU's: lines neither regards as a border are left out (Crimea, the Green Line on Cyprus, Somaliland, Hong Kong, Macao), the Kerch Strait is Ukraine's border with Russia, the Golan Heights' line is on the Israeli side, Western Sahara's is its border with Morocco, and the other borders that aren't settled are dashed.

## Author

Made by Jens Tordenskjold Hammer ([JLHammer](https://github.com/JLHammer)), Web Developer student at Techcollege.
