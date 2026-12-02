// Place names (scene/Labels.tsx): the default globe, zoomed in over Europe, the far
// side, the flat map and English, and the default globe on the two screen sizes we
// expect, where the captions under the markers depend on how the pins cluster. Saves
// a screenshot of each to compare by eye.
import type { MapState } from "../src/hooks/store/mapStore.ts";
import {
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchToggle,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("labels");
// The real GPU: under software GL the switch to the flat map takes over 30 s.
const browser = await launch({ gpu: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

/** Where the camera is: what each shot moves it to. */
type Camera = Pick<MapState, "center" | "altitude">;

/** Moves the camera straight to a spot, stopping any flick or flight. */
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

await shot("globe-default");
await shot("europe-mid", { center: { lat: 50, lng: 10 }, altitude: 1 });
await shot("europe-close", { center: { lat: 45, lng: 5 }, altitude: 0.4 });
await shot("far-side", { center: { lat: 0, lng: -100 }, altitude: 2 });

await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await shot("flat-default", null);
await shot("flat-europe", { center: { lat: 48, lng: 10 }, altitude: 0.35 });

await page
  .getByRole("button", { name: /english/i })
  .click()
  .catch(() => log("language", "no button"));
await shot("flat-europe-en", null, 2500);

// Back to the globe, still in English, then in Danish.
await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page).catch(() => log("switch", "timed out"));
// Where the map starts, and how far out it zooms, as the app has them.
const { home, farthest } = await page.evaluate(() => ({
  home: { center: { ...window.__app.HOME }, altitude: window.__app.GLOBE_ALTITUDE.default },
  farthest: window.__app.GLOBE_ALTITUDE.max,
}));
for (const language of ["en", "da"]) {
  if (language === "da") {
    const button = page.getByRole("button", { name: /dansk/i });
    await switchToggle(button).catch(() => log("language", "no button"));
  }
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await shot(`globe-${height}-${language}`, home, 2500);
  }
}
await page.setViewportSize({ width: 1280, height: 720 });
await shot("globe-720-zoomed-out", { ...home, altitude: farthest });

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
