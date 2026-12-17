# Software assessment

A review of the Erasmus+ World Map (kiosk and public website), graded from 0 to 10 against professional standards for a production kiosk and website kept by a small team.

- **Date:** 26 November 2026
- **Assessed:** a frozen copy of branch `develop` at `73c48be` plus the uncommitted work, taken at 09:55 (87 changed tracked files and 35 new files)
- **Method:** three rounds on the same copy. Round 1: a fresh assessment by four reviewers (code, tests and process, running behaviour, users). Round 2: three reviewers checked round 1 independently, and a separate run on a quiet machine re-measured performance and ran every browser check. Round 3: calibration, which settled the disagreements, with a few extra measurements where the evidence conflicted
- **Tools used:** type check, oxlint, Prettier, Vitest with coverage, mutation testing (179 planted bugs), import-graph and duplication scripts, production builds, `npm audit`, axe-core, scripted Chrome, Firefox and WebKit, fault injection, a 36-minute soak, `perf.ts` and frame-time scripts on the real graphics card (Intel UHD 630), read-only GROQ on both datasets
- **Not measured:** the final kiosk TV and its touch layer, a screen reader, Studio used by a logged-in editor, a soak longer than 36 minutes, real phones, the Netlify dashboard and deployed site, the Sanity member list, and the drawSQL diagram (it needs a login)

## Overall: 6.8 / 10 (likely range 6.5–7.1)

A weighted score of four groups (next section). The core is well engineered: clean code, a strong frame loop, good unit tests and a smooth, thorough Danish and English set-up. The score is held down by what an unattended kiosk and a public website need around that core: an idle reset, recovery from errors, contrast and keyboard access, CI, browser checks that fail on their own, and committed work.

The range rests on three things. Each area is scored in half points, so each can be off by about 0.25. The model is robust: equal weights inside each group give 6.8 as well, and the three rounds' scores fed through the same model give 6.7, 6.7 and 6.8. What wasn't measured (above) could still move a few areas.

## How the score was built

| Group                                  | Weight | Score | Contribution    |
| -------------------------------------- | ------ | ----- | --------------- |
| Functionality and reliability          | 40%    | 7.1   | 2.830           |
| Code and architecture                  | 25%    | 7.9   | 1.975           |
| Usability, accessibility and languages | 20%    | 6.7   | 1.333           |
| Tests and process                      | 15%    | 4.7   | 0.709           |
| **Overall**                            |        |       | **6.847 → 6.8** |

Group scores are weighted averages of the areas below (weights in the tables). Each problem counts in one area only: the idle reset under Functional completeness, the white page and reload loops under Reliability, the no-WebGL loop under Compatibility, contrast under Accessibility, uncommitted work under Version control. Content in the `production` dataset is an editorial task, so it is reported but not in the overall.

Confidence: **High** = measured or tested, **Medium** = judged from reading the code.

## Functionality and reliability: 7.1

| Area                     | Weight | Score | Confidence  | Reasoning                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------ | ------ | ----- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Functional completeness  | 25%    | 7.5   | High        | Must 94.6% (34 done, 2 partly, 1 not done), Should 80% (16 of 20). The missing Must is the idle reset: `resetView` in [mapStore.ts](frontend/src/hooks/store/mapStore.ts) has no caller. Clouds, exchange arcs and map style are missing.                                                                                                                                                             |
| Functional correctness   | 20%    | 8     | High/Medium | What is built behaves as specified: spin 3°/s, fades 0.2/0.15 s, dock closes after 30 s, date filters, language switch, reduce motion. The page lock is partial: panel text can be selected and long-pressed.                                                                                                                                                                                         |
| Reliability and recovery | 25%    | 6     | High        | Handles a Sanity outage mid-session, going offline, context loss (one reload), bad coordinates and 1000 activities. But a render error outside the map leaves a white page for good (345 s, no reload), one missing optional file reloads the page 7–8 times a minute without end, a start-up outage over ~40 s leaves no content for up to 5 minutes, and there is no nightly reload.                |
| Performance efficiency   | 15%    | 6.5   | High        | Steady 1080p scenes fit the 60 fps budget on the UHD 630 (home 12 ms, flat 7.5–10 ms, spin 7.3 ms). The 2D switch from rest averages 14–17 ms but has 1–4 hitches of 50–150 ms. After zooming in close and back out, the globe runs at about 25 fps for 3 s and freezes for 0.4–2.4 s within the next few seconds. First visit 9.0 MB with one 1.3 s blocking task; 4K is over budget in most scenes. |
| Compatibility            | 10%    | 7.5   | High        | Works in Chrome, Firefox and WebKit, at 1280×720, 1080p, 4K, on phone and tablet sizes, by touch and mouse. Without WebGL there is no message: the page reloads every 5–6 s. The interface is tiny on 4K at scale 1.                                                                                                                                                                                  |
| Long-run stability       | 5%     | 7.5   | Medium      | 36-minute soak: 0 reloads, 0 errors, heap +0.04 MB a minute after GC. WebGL buffer low points rose slowly; a 24-hour run would show whether they level off.                                                                                                                                                                                                                                           |

## Code and architecture: 7.9

| Area                   | Weight | Score | Confidence | Reasoning                                                                                                                                                                                                                                                      |
| ---------------------- | ------ | ----- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code structure         | 10%    | 8     | High       | Clear layers, 0 import cycles, 0 unused files. The folder rules aren't written in the repo and have drifted (6 hooks at the root of `hooks/`, about 25 types in `lib/`).                                                                                       |
| Architecture           | 15%    | 8     | High       | `CameraRig` is the only camera writer, per-frame code reads the store without re-rendering, data is fetched outside the Canvas, refetching waits for a finger to lift, and debug code is removed from the build. Failure handling is scored under Reliability. |
| Code quality           | 15%    | 8.5   | High       | Type check, oxlint and hook rules clean; 0 `any`; every timer and listener cleaned up. Some dead code (`useActivities`, `arcs.ts` used only by tests) and comments that describe the idle reset as working.                                                    |
| Complexity             | 5%     | 7.5   | High       | Mean 1.55 per function, but three hotspots grew: `CameraRig` frame 34, `Labels` frame 31, `stepViewSwitch` 25.                                                                                                                                                 |
| SOLID                  | 5%     | 7.5   | Medium     | The settings registry is open for extension. Each panel setter in `mapStore` closes the others by hand, so a new panel touches several setters.                                                                                                                |
| DRY                    | 5%     | 7.5   | High       | 3.4% of the code is repeated: pointer handlers in six panels, six near-identical round buttons, the photo projection in three queries.                                                                                                                         |
| Type safety            | 10%    | 8     | High       | Strict (by TypeScript 7's default, not stated), typed GROQ results. 64 places fail `noUncheckedIndexedAccess`; two geo files are parsed without validation.                                                                                                    |
| Data and content model | 10%    | 8.5   | Medium     | References, Danish validation messages, date and duration checks, a protected singleton. Hidden and expired documents can still be read from the public API. Not checked against the drawSQL diagram.                                                          |
| Security               | 10%    | 7.5   | High       | Small surface: read-only public data, no token, no secrets, no raw HTML, 0 cookies, no third parties besides Sanity. No security headers in [netlify.toml](netlify.toml). Studio audit 18 (2 high, in the CLI chain).                                          |
| Documentation          | 10%    | 7.5   | Medium     | Excellent comments that explain why; accurate setup and credits. Missing for a handover: a kiosk runbook, an architecture overview, the Netlify step for `VITE_SANITY_*` (without them the site is a white page), the browser checks.                          |
| Technical debt         | 5%     | 7     | Medium     | One 1.67 MB script, dead code, a dev-tools package as a runtime dependency, debug strings in the bundle. The dependency versions are current releases, not a risk in themselves.                                                                               |

## Usability, accessibility and languages: 6.7

| Area                      | Weight | Score | Confidence | Reasoning                                                                                                                                                                                                                                                           |
| ------------------------- | ------ | ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI and visual design      | 20%    | 7.5   | High       | A calm, consistent dark glass look in both languages and views. At 1280×720 the information panel and the activity panel run under the bottom-right buttons. A white page shows for 0.15–0.8 s on every load. The settings main page holds one switch.              |
| Interaction and usability | 25%    | 7     | High       | Tapping a pin flies to it and opens its activity panel; tapping the map closes it; stacked places are grouped. No loading, empty or error message: when Sanity is down, or on `production` today, the globe is simply bare. Dock icons have no names until pressed. |
| Accessibility             | 25%    | 5.3   | High       | Strong for kiosk visitors on motion and target size; weak on contrast, and on the website the activities can't be reached by keyboard or screen reader. See the table below.                                                                                        |
| Languages                 | 20%    | 7.2   | High       | Very solid interface and switching. Danish fallback text isn't marked as Danish, and Studio doesn't show what lacks English. See the table below.                                                                                                                   |
| Editor experience         | 10%    | 6.5   | Medium     | Danish titles, help texts and validation. But Studio's own interface and default messages are English, the Vision tool is visible, and there is no list of live, expired or untranslated content.                                                                   |

Not in the overall: **Content 5** (High). `demo` is realistic and complete (70 activities, 35 places in 18 countries, AI photos labelled). `production` has only the information text.

### Accessibility (WCAG 2.2): 5.3

Each audience is scored by impact, then kiosk 60% and website 40%: 0.6 × 6.3 + 0.4 × 3.8. Testing is scored under Tests and process, not here. Letters in brackets are WCAG levels.

| Area                 | Kiosk weight | Website weight | Score | Confidence | Reasoning                                                                                                                                                               |
| -------------------- | ------------ | -------------- | ----- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contrast             | 30%          | 15%            | 4.5   | High       | Corner icons and toggles drop to 1.18–2.18:1 over the Sahara and polar ice at midday (1.4.11, AA). On the default flat map the dock icon is 2.3–3.0:1. Panels are ≥9:1. |
| Motion               | 15%          | –              | 9     | High       | Reduce motion cuts camera moves from 16–40 steps to 0–1, follows the system setting, and explains disabled switches.                                                    |
| Touch targets        | 15%          | –              | 8.5   | High       | All ≥44 px except Reset (40 px high), the spacing choices and the range slider.                                                                                         |
| Text size            | 15%          | –              | 5.5   | Medium     | Fixed pixels; labels 10–12 px and meta text 11–13 px are small at 1–2 m from a wall TV. No text-size setting.                                                           |
| Use without gestures | 15%          | –              | 5     | High       | Zooming out needs a pinch (2.5.1, A); moving the map needs a drag (2.5.7, AA).                                                                                          |
| Names, roles, states | 10%          | 10%            | 7     | High       | Translated labels and switch roles. The language toggle's name doesn't contain its visible text (2.5.3, A); the canvas has no name.                                     |
| Keyboard             | –            | 30%            | 2.5   | High       | 15–16 Tab stops, 0 of 35 places reachable, keys don't move the map (2.1.1, A).                                                                                          |
| Focus                | –            | 20%            | 3.5   | High       | The dock is the good example. The five panels, the stacked list and the activity panel don't take focus, don't close on Escape and lose focus on close (2.4.3, A).      |
| Structure            | –            | 25%            | 4     | High       | No main landmark, no h1, no live region, no text alternative for the map (1.1.1, A). axe on the build: 4–5 rule types, none critical.                                   |
| **Audience score**   | **6.3**      | **3.8**        |       |            |                                                                                                                                                                         |

### Languages (Danish and English): 7.2

| Area                 | Weight | Score | Confidence | Reasoning                                                                                                       |
| -------------------- | ------ | ----- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| Interface text       | 15%    | 9     | High       | All in [strings.ts](frontend/src/i18n/strings.ts), typed so each string exists in both languages.               |
| Formatting           | 10%    | 9     | High       | Plurals, dates, numbers and country names from `Intl`; date-only values handled across time zones.              |
| Switching            | 15%    | 9     | High       | Interface, content, page language and title switch together and are remembered.                                 |
| Content model        | 10%    | 7     | High       | Danish required, English optional. Place names and photo authors can't be translated.                           |
| Missing translations | 15%    | 4.5   | High       | Falls back to Danish without `lang="da"` (3.1.2, AA) or a note; 5 of 47 shown activities lack an English title. |
| Help for editors     | 10%    | 5     | Medium     | No warning or list of what lacks English.                                                                       |
| Text quality         | 10%    | 7.5   | Medium     | Natural; small slips ("turn" and "spin", "landenavne" vs "names").                                              |
| Adding a language    | 5%     | 6     | Medium     | Strings are ready; the toggle and `otherLanguage` assume two.                                                   |
| Translation coverage | 10%    | 7     | High       | `demo`: all news, educations and photos; 64 of 70 activities.                                                   |

Language tests (6, unit tests only) are counted under Tests and process.

## Tests and process: 4.7

| Area                            | Weight | Score | Confidence | Reasoning                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ------ | ----- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit tests                      | 25%    | 7.5   | High       | 372 of 372 pass in about 5–7 s; behaviour-named, deterministic. Lines: `lib` 84.8%, stores 72.9%, overall 34%. Some spec numbers aren't pinned (spin speed, zoom limits, sun disc size).                                                                                                                                        |
| Test effectiveness              | 10%    | 7     | High       | Of 179 planted bugs, about 78% were caught (equivalent mutants excluded).                                                                                                                                                                                                                                                       |
| Component and integration tests | 15%    | 1.5   | High       | None: no component, hook, query or scene test, so `ui`, `scene` and the data hooks are at 0%.                                                                                                                                                                                                                                   |
| Browser checks (e2e)            | 15%    | 4.5   | High       | 18 broad, well-written scripts; on the real GPU 38 of 39 runs passed. But only one line asserts, so a pass means a person read about 400 lines of output; on the default software renderer (0.15 fps here) four view-switch scripts can't finish; they need the dev server and live data; `settings.ts` fails about 1 run in 5. |
| CI/CD                           | 15%    | 3     | High       | No CI. Netlify runs the type check and build only; tests, lint, format and the Studio are never checked automatically. The Studio isn't deployed.                                                                                                                                                                               |
| Version control                 | 10%    | 5     | High       | 49 clear commits, but no commit since 24 Nov, about 5,000 lines of code (35 new files) only in the working tree, and `main` 34 commits behind. No tags.                                                                                                                                                                         |
| Observability                   | 10%    | 3     | Medium     | Console only. Nobody is told when the kiosk shows a white page or keeps reloading. Proportionate for one school kiosk, but a heartbeat would cost little.                                                                                                                                                                       |

## Measurements

| Check                      | Result                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| Type check, lint, format   | 0 errors in frontend and Studio; Prettier clean                                                |
| Unit tests                 | 372 of 372 pass (34 files)                                                                     |
| Line coverage              | 34% overall; `lib` 84.8%, `hooks/store` 72.9%; `ui`, `scene`, data hooks 0%                    |
| Mutation testing           | 179 planted bugs, about 78% caught                                                             |
| Browser checks             | 38 of 39 runs pass on the real GPU; 1 assertion in 18 scripts                                  |
| Complexity                 | Mean 1.55; 3 functions above 20 (34, 31, 25)                                                   |
| Duplication                | 3.4% of non-test code                                                                          |
| Bundle                     | One 1,673 kB script (487 kB gzipped)                                                           |
| First visit                | 9.0 MB, of which 7.9 MB are two 8K JPEGs                                                       |
| Load, production build     | First paint 0.37 s; globe and pins 1.97 s; longest blocking task 1.3 s; Fast 4G globe 10.1 s   |
| Frame time, 1080p, UHD 630 | Home 12.0 ms, drag 14.2–14.9, flat 7.5–10.0, spin 7.3–7.5 (budget 16.7)                        |
| 2D switch from rest        | 14.2–17.0 ms average, 1–4 frames of 50–150 ms per switch                                       |
| After zooming in and out   | About 40 ms per frame for 3 s, then one frame of 0.4–2.4 s                                     |
| Frame time, 4K             | Home 27 ms, switch to 2D 65 ms                                                                 |
| Soak, 36 minutes           | 0 reloads, 0 errors, heap +0.04 MB a minute                                                    |
| Render error in a panel    | White page, still white after 345 s                                                            |
| Missing moon file          | 7–8 reloads a minute, globe never shows                                                        |
| No WebGL                   | Reload every 5–6 s, no message                                                                 |
| Sanity down at start       | 40 s → content at 52 s; 75–90 s → nothing for about 5 minutes                                  |
| Contrast over bright map   | Corner icons 1.18–2.18:1 at midday (3:1 needed)                                                |
| Keyboard                   | 0 of 35 places reachable                                                                       |
| Requirements               | Must 94.6%, Should 80%                                                                         |
| `npm audit`                | Frontend 0; Studio 18 (2 high, CLI chain)                                                      |
| Datasets                   | `demo` 70 activities, 35 places, 12 educations, 8 news; `production` only the information text |
| Privacy                    | 0 cookies; requests only to the site and Sanity's CDN                                          |

About the 2D switch: `perf.ts` reports 42–44 ms for "1080p switch to 2D". That scene starts the switch right after zooming in close and back out. The same 3 seconds without any switch measured about 40 ms a frame, so the number mostly shows the zoom-out problem, not the switch. A visitor who switches from the start view sees the 14–17 ms figure, with its hitches.

## Recommended fixes

The High fixes would likely bring the overall to about 7.2 (7.0–7.4): mainly the idle reset (completeness 7.5 → 8.5), the error boundary and nightly reload (reliability 6 → 7), contrast (accessibility about +0.8), the zoom-out stutter (performance 6.5 → 7), CI (3 → 6), committed work (5 → 6.5) and asserting browser checks (4.5 → 6).

### High priority

- [x] **1. Wire up the idle reset and add the nightly reload.** `resetView` ([mapStore.ts:316](frontend/src/hooks/store/mapStore.ts)) and `lastTouchAt` exist; a timer hook that calls one from the other is missing. Add the agreed reload at night (e.g. 04:00). Then correct the comments that describe it as working. Done 27 Nov: [useIdleReset.ts](frontend/src/hooks/useIdleReset.ts) resets a minute after the last touch and reloads at 04:00 once idle and the server answers ([idleReset.ts](frontend/src/lib/overlay/idleReset.ts)).
- [x] **2. Add an error boundary around the whole app** that calls `scheduleReload` from [reload.ts](frontend/src/lib/reload.ts), plus `error` and `unhandledrejection` handlers. Today only the Canvas has one ([MapScene.tsx:52](frontend/src/scene/MapScene.tsx)). Give `body` its background colour in [index.html](frontend/index.html), which also removes the white flash. Done 27 Nov: [ErrorBoundary.tsx](frontend/src/ui/ErrorBoundary.tsx) wraps the app and the scene, and `reloadOnUncaughtErrors` in [reload.ts](frontend/src/lib/reload.ts) handles the rest.
- [x] **3. Make the corner buttons, toggles and dock icon readable over any map** with a near-solid dark backing ([roundButton.ts](frontend/src/styles/roundButton.ts), [Toggle.tsx](frontend/src/ui/Toggle.tsx), [DockButton.tsx](frontend/src/ui/DockButton.tsx)). Re-measure over the Sahara and the ice at midday, in both views. Done 30 Nov and 7 Dec: the round buttons, both toggles, the zoom pill and the clock sit on dark glass (`glassDark`, about 10:1 for white even over pure white). The folded dock icons stay bare for a calm screen, with a solid 1px dark rim (`iconRim`) round their lines instead of the soft shadow, checked over white, ice, desert and sea colours.
- [x] **4. Find the stutter after zooming out.** Record a performance trace while zooming out from close up; the time goes to WebGL calls, so suspect label or cluster textures being made again as clusters re-form ([labelTexture.ts](frontend/src/lib/markers/labelTexture.ts)). Then look at the 50–150 ms hitches at the start of each switch (for example, warm up the programs the morph uses). In [perf.ts](frontend/e2e/perf.ts), let the scene settle before "switch to 2D", and save a baseline with `--save`. Done 7 Dec: the stutter wasn't real. The 0.4–3.5 s freezes came from measuring with vsync and the frame-rate limit off, which floods the graphics card's queue so Chrome stalls for a second or more now and then (seen on Intel and NVIDIA). Garbage collection, the app's own code, shader recompiles and texture memory were ruled out. At the screen's own 60 fps, zooming out has no frame over 33 ms, and switching to 2D and back has 2 and 1 frames over 33 ms and none over 50 ms (median of 3 runs on the UHD 630). These numbers come from perf.ts's new "Smoothness at 60 fps" section. perf.ts now lets the scene settle for 3 s before "switch to 2D", and the baseline is saved ([2026-12-07-1026.json](frontend/e2e/benchmarks/intel-core-i7-9750h-intel-uhd-graphics-630/2026-12-07-1026.json)). Its unthrottled frame times are only for comparing how much each version asks of the graphics card, and they're noisy (home 16.1 ms in one section, 10.7 ms in another of the same run). The one real freeze left, about 1.2 s soon after each load, has moved to fix 16.
- [ ] **5. Commit the pending work** in logical pieces, and merge `develop` into `main` for the hand-in. Partly done 9 Dec: the pending work is committed in nine pieces and pushed to `develop`. The merge into `main` is left for the hand-in.
- [x] **6. Add CI** (GitHub Actions) that runs the type check, lint, format check, unit tests and build for both apps, and fails when `npm run typegen` changes the generated types. Done 9 Dec: [ci.yml](.github/workflows/ci.yml) runs three jobs on every push and pull request to `main` and `develop` (format; the frontend's lint, tests and build; the Studio's lint, type check, build and TypeGen check), and `npm run check` runs the same locally. Its first run on `develop` passed.
- [x] **7. Make the browser checks fail on their own:** an assert helper with a non-zero exit, the real GPU by default (the `gpu` option in [common.ts](frontend/e2e/common.ts) exists), one `npm run e2e` with a pass/fail summary, and a real tap to open the dock in `settings.ts`. Done 16–17 Dec: `check`, `checkThat`, `checkNoErrors` and `finish` in common.ts, the real GPU by default, and `npm run e2e` ([run.ts](frontend/e2e/run.ts)) with a pass/fail table and each script's output in `e2e/shots/<name>/output.log`. Every script now checks what it used to print, and positions are checked against the layout rules they follow (`placement()` reads [placement.ts](frontend/src/lib/overlay/placement.ts) from the dev server), not pixels recorded once. The settings check opens the dock with a real click on its icon.
- [x] **8. Before launch, fill `production`** with real content, or point the site at `demo` until then. Today the live site would show an empty globe. Done 7 Dec: the live site reads `demo` (`VITE_SANITY_DATASET` in [netlify.toml](netlify.toml)) until real Erasmus+ activities are entered in `production`.

### Medium priority

- [ ] **9. Stop the reload loops.** Give optional layers (moon, stars, labels, coastlines) their own boundary that hides the layer; count reloads in `sessionStorage` and back off; check for WebGL before mounting and show a message; let `countryNames` return the code when `Intl` throws on a malformed one ([countryNames.ts:49](frontend/src/i18n/countryNames.ts)). Partly done 27 Nov: error reloads back off (5 s, 30 s, 3 min, 10 min, counted in `sessionStorage`) and wait for the server; the rest is still to do.
- [x] **10. Keep retrying at start-up until data arrives**, and use one retry layer instead of both Sanity's and React Query's ([queryClient.ts](frontend/src/sanity/queryClient.ts)). Done 2 Dec: the Sanity client's own retries are off (`maxRetries: 0` in [client.ts](frontend/src/sanity/client.ts)), so React Query is the only layer. Once its 5 retries have run out, content that never loaded is tried again every 30 seconds ([useBackgroundRefresh.ts](frontend/src/hooks/queries/useBackgroundRefresh.ts)) and when the browser comes back online. Checked by `npm run e2e:content-status`.
- [ ] **11. Manage focus in the panels, the stacked list and the activity panel** as the dock does: move it in, close on Escape, give it back. [Panel.tsx](frontend/src/ui/Panel.tsx) is the shared place for it.
- [ ] **12. Add a list of places and activities** that opens what the pins open, reachable by touch, keyboard and screen reader, and give the canvas a name.
- [ ] **13. Add zoom-in and zoom-out buttons**, and a way to move without dragging (the list in fix 12 can fly to a place). Partly done 27 Nov: the zoom pill has zoom-in and zoom-out buttons ([CameraControls.tsx](frontend/src/ui/CameraControls.tsx), named ZoomButtons until 16 Dec), with a reset button between them since. Moving without dragging waits for fix 12.
- [ ] **14. Keep the information panel and the activity panel above the bottom-right buttons** at 1280×720 ([InfoPanel.tsx:102](frontend/src/ui/InfoPanel.tsx) ignores `PANEL_BOTTOM_PX`).
- [ ] **15. Show loading, empty and error messages**, e.g. "Ingen aktiviteter lige nu" and "Kunne ikke hente indholdet". Partly done 30 Nov: [MapStatus.tsx](frontend/src/ui/MapStatus.tsx) shows the error and empty messages ([contentStatus.ts](frontend/src/lib/overlay/contentStatus.ts), checked by `npm run e2e:content-status`). The loading message is left to the loading screen (fix 16).
- [ ] **16. Lighten the first load:** KTX2 textures (planned), smaller textures for the website, or decoding off the main thread, and a loading screen. Decide on a DPR cap if the TV turns out to be 4K. Also deal with the 1.1–1.3 s frame about 3 s after every load, found under fix 4 and probably the first texture upload: the loading screen should hide it, and KTX2 should shorten it.
- [ ] **17. Mark Danish fallback text with `lang="da"`** ([languages.ts](frontend/src/sanity/languages.ts) needs to return the language), translate the photo credit, and add a Studio warning for missing English.
- [ ] **18. Write the handover documentation:** a kiosk runbook (browser, kiosk mode, autostart, screen sleep, what to do on a white screen; the kiosk needs internet to start, and copes with outages once running), a short architecture overview, ~~the Netlify environment variables~~, the browser checks, and deploy the Studio. Netlify part done 16 Dec: both `VITE_SANITY_*` are in [netlify.toml](netlify.toml), the build stops without them ([vite.config.ts](frontend/vite.config.ts)), and the README names the live address and the release steps. Test on the kiosk whether its browser loads the map by itself after starting offline: unplug the network, boot, plug it back in. Chrome reloads its own "no internet" page when the connection returns, but check that it does in kiosk mode. If it doesn't, add a small local start page that waits until the site answers.
- [ ] **19. Add component and hook tests** (Testing Library) for ActivityPanel, NewsPanel, Dock and Toggle, and fake-timer tests for the background refresh, touch tracking and the new idle reset. Partly done 16 Dec: Testing Library and jsdom are set up (a test opts in with `// @vitest-environment jsdom`), with tests for Toggle, PanelButton, touch tracking ([useTouchTracking.test.ts](frontend/src/hooks/useTouchTracking.test.ts)) and the background refresh with fake timers. ActivityPanel, NewsPanel, Dock and the idle reset hook still have none.
- [x] **20. Finish the page lock:** no text selection and no long-press menu on the kiosk ([GlobalStyle.ts:81](frontend/src/styles/GlobalStyle.ts) only covers buttons). Done 2 Dec: `body` turns off text selection and the touch callout for the whole page, one `contextmenu` listener in [main.tsx](frontend/src/main.tsx) blocks the browser's menu, and buttons use `touch-action: pan-x pan-y`, so a pinch that starts on one no longer zooms the page. The one-off rules in the dock, the activity chips and the zoom buttons are gone.
- [ ] **21. Replace the panel booleans in `mapStore` with two slots**, `leftPanel` and `rightPanel` ([mapStore.ts:225-305](frontend/src/hooks/store/mapStore.ts)). Partly done 16 Dec: the three right-hand panels are one `rightPanel` slot, opened and closed through `setPanelOpen` and `togglePanel` with one rules table (`PANEL_RULES`, also saying which panels a tap on the map closes) in place of ten actions. The left side keeps `newsOpen` and `creditsOpen`, as the news drawer and the credits panel can be open together.
- [ ] **22. Let the kiosk report failures**, e.g. a heartbeat or uptime ping after a GDPR check, and show the build version in the credits.

### Low priority

- [ ] **23. Add security headers** (CSP, `X-Content-Type-Options`, `frame-ancestors`, `Referrer-Policy`) to [netlify.toml](netlify.toml). Update the Studio's dependencies, but not with `npm audit fix --force` (it installs `sanity@6.1.0`).
- [ ] **24. Split the three complexity hotspots** (`CameraRig`, `Labels`, `stepViewSwitch`) into tested steps in `lib`. Partly done 16 Dec: Labels' row of hours is worked out in [hourRow.ts](frontend/src/lib/sky/hourRow.ts) with its own tests, and the hours and regions share one fade-and-place step; the zoom buttons' motion, reduced motion included, moved out of their component into CameraRig (`stepZoomButtons`). The sky calendar is split by job into three files, which together are no shorter; ScaleBar is left whole on purpose, as its parts share the one bar's refs. `stepViewSwitch` and the rest of CameraRig are as they were.
- [ ] **25. Pin the spec numbers in tests** (spin speed with `dt ≠ 1`, zoom limits, sun disc size, star directions) and kill the surviving mutants that matter.
- [ ] **26. Remove dead code:** two unused types, the dev-tools dependency and the debug strings in the build. Keep `arcs.ts` only if the arcs are coming. Corrected 16 Dec: `useActivities` isn't dead, as the settings panel's figures ([SettingsStats.tsx](frontend/src/ui/SettingsStats.tsx)) use it.
- [ ] **27. Tighten types:** state `strict`, turn on `noUncheckedIndexedAccess`, validate the coastline, border and star files when parsed. Partly done 3 Dec: `strict` and `noUncheckedIndexedAccess` are on for the frontend and the Studio. The coastline, border and star files are still trusted as they are.
- [ ] **28. Share repeated code:** one panel component for the touch handlers, one corner button, one GROQ photo fragment, one marker computation for `Labels` and `Pins` (memoise `byId` in [useMapMarkers.ts](frontend/src/hooks/useMapMarkers.ts)). Partly done 16 Dec: the panels' touch handlers are gone (touch tracking tells a closing touch apart on its own), and there's one GROQ photo fragment ([photo.ts](frontend/src/sanity/groq/photo.ts)), one name tag style, one style for the buttons in a pill and one unfold transition. The corner buttons and the marker computation are as they were.
- [ ] **29. Write the folder rules into the frontend README**, and move `ActivityPanel` and `ActivityChips` into a `scene/overlay` folder. Partly done 3 and 9 Dec: the [frontend README](frontend/README.md) has the folder rules, where a type goes and the topic folders in `lib/`. `ActivityPanel` and `ActivityChips` are still in `ui/`.
- [ ] **30. Add a main landmark, an h1 and a live region**, put the visible text in the toggles' names, and make the scrolling information panel focusable.
- [ ] **31. Consider larger text or a text-size setting** once the screen and viewing distance are known.
- [ ] **32. Improve Studio for editors:** the Danish locale, Vision hidden from editors, lists of live, expired and untranslated content, and a note that hidden content is still public.
- [ ] **33. Add the page basics** in `index.html`: description, social preview, `noscript`, theme colour.
- [ ] **34. Build the missing Should layers** when there's time: clouds, exchange arcs and map style. Map style dropped 3 Dec: one satellite style, which can be dimmed (see REQUIREMENTS, Decisions). Clouds built 4 Dec, so the exchange arcs are left.
- [ ] **35. Small items:** round the news query's `$now` to the minute so the CDN can cache it ([news.ts](frontend/src/sanity/groq/news.ts)); refresh the prefetched other language; cross-test the two copies of `duration.ts`; let `perf.ts` wait a moment before its busy check.

## Strengths

- Clean code by every automatic measure: 0 type errors, 0 lint findings, 0 `any`, 0 import cycles, in both apps.
- A frame loop built for a kiosk: one camera writer, per-frame reads without re-renders, debug tools removed from the build (checked in the bundle).
- Unit tests that test behaviour, with reference data for the sun and moon, and about 78% of planted bugs caught.
- Smooth steady scenes at 1080p on the reference graphics card, and stable over 36 minutes.
- Recovers on its own from a Sanity outage mid-session, going offline, a lost WebGL context and bad coordinates.
- Runs in Chrome, Firefox and WebKit, on large and small screens.
- A thorough Reduce motion mode, and touch targets of 44 px almost everywhere.
- A strong Danish and English set-up: typed strings, `Intl` formatting, everything switches together.
- Privacy: no cookies, no trackers, no third-party fonts.
- Broad, well-commented browser checks that pass on the real GPU.

## Changes from the previous assessment (25 Nov)

Overall 7.5 → 6.8. The code changed little (326 → 372 tests, a few features, more uncommitted work); most of the move is new evidence and the new model.

- **Method:** the overall is now a weighted score, not a judgement. The 25 Nov scores fed through the same model give 7.2, so about 0.3 of the drop is the method and 0.4 is new evidence.
- **Measured for the first time:** mutation testing (unit tests 9 → 7.5), fault injection (reliability 6.5 → 6), load and frame times on a quiet machine (performance 7 → 6.5), Firefox and WebKit (compatibility 8 → 7.5, held down by the no-WebGL loop), axe and the zoom-out stutter.
- **Judged more strictly:** documentation 9 → 7.5 (no runbook or deploy variables), data model 9 → 8.5, security 8 → 7.5, UI 8.5 → 7.5 (overlap at 1280×720, white flash), languages 8 → 7.2, architecture 8.5 → 8, technical debt 8 → 7.
- **Accessibility 5.5 → 5.3:** same facts plus the dock icon on the default flat map, now weighted by audience instead of averaged.
- **Process got worse:** version control 6.5 → 5 (more uncommitted work, no commits since 24 Nov), CI 4 → 3.
- **Measured better:** complexity 7 → 7.5 and DRY 7 → 7.5 (whole code measured), browser checks 4 → 4.5 (they pass on the real GPU).
- **Fixed since then:** none of the earlier recommendations that the reviewers came across was found done (the 31 were not re-checked one by one); they are carried into the list above.
