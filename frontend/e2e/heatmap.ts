// The climate zones (lib/map/heatmap.ts, scene/shaders/globe.ts): on the globe from the
// side and over a pole, at night, in June and December, on the flat map, and the right
// dock with its switch.
// Saves a screenshot of each to compare by eye, and fails on console errors.
import type { MapState } from "../src/hooks/store/mapStore.ts";
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.ts";

const OUT = outDir("heatmap");
// The real GPU: under software GL the switch to the flat map takes over 30 s.
const browser = await launch({ gpu: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
await page.evaluate(() => {
  window.__settings.getState().resetSettings();
  window.__settings.getState().setSetting("idleSpin", false);
  window.__settings.getState().setSetting("heatmap", true);
});

/** Where the camera is: what each shot moves it to. */
type Camera = Pick<MapState, "center" | "altitude">;

const moveCamera = (camera: Camera) =>
  page.evaluate(
    (camera) =>
      window.__store.setState({ ...camera, flickVelocity: { x: 0, y: 0 }, returnTo: null }),
    camera,
  );

async function shot(name: string, camera?: Camera | null, settleMs = 1500) {
  if (camera) await moveCamera(camera);
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

// Side on, so the whole run from pole to pole shows, at noon over Africa and at midnight.
await page.evaluate(() => window.__store.getState().setSkyTime(new Date("2026-03-20T11:00:00Z")));
await shot("globe-day", { center: { lat: 0, lng: 15 }, altitude: 2.5 });
await page.evaluate(() => window.__store.getState().setSkyTime(new Date("2026-03-20T23:00:00Z")));
await shot("globe-night", { center: { lat: 0, lng: 15 }, altitude: 2.5 });
// The seasons: in June the warm colours move north with the sun, in December south.
await page.evaluate(() => window.__store.getState().setSkyTime(new Date("2026-06-21T11:00:00Z")));
await shot("globe-june", { center: { lat: 0, lng: 15 }, altitude: 2.5 });
await page.evaluate(() => window.__store.getState().setSkyTime(new Date("2026-12-21T11:00:00Z")));
await shot("globe-december", { center: { lat: 0, lng: 15 }, altitude: 2.5 });
await page.evaluate(() => window.__store.getState().resetSkyTime());
await shot("north-pole", { center: { lat: 89, lng: 10 }, altitude: 2 });
await shot("europe-close", { center: { lat: 50, lng: 10 }, altitude: 0.5 });

await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await shot("flat-default", { center: { lat: 0, lng: 10 }, altitude: 2 });

await page.evaluate(() => window.__settings.getState().setSetting("heatmap", false));
await shot("flat-off", null, 1000);

await page.evaluate(() => window.__store.getState().setDockOpen("right", true));
await shot("dock-flat", null, 1000);

log("errors", errors.length ? errors : "none");
await browser.close();
if (errors.length) process.exit(1);
