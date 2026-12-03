// The sun-time lines (scene/SunTime.tsx) and their hours (scene/Labels.tsx): on the
// globe, zoomed in over Europe, over the poles, at a moment picked in the sky calendar
// (so the noon line moves with the sun), on the flat map, in English and on the big
// screen, and the right dock with its ninth switch. Saves a screenshot of each to compare by eye, and
// fails on console errors.
import type { MapState } from "../src/hooks/store/mapStore.ts";
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.ts";

const OUT = outDir("sun-time");
// The real GPU: under software GL the switch to the flat map takes over 30 s.
const browser = await launch({ gpu: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
await page.evaluate(() => {
  window.__settings.getState().resetSettings();
  window.__settings.getState().setSetting("idleSpin", false);
  window.__settings.getState().setSetting("sunTime", true);
});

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
await shot("europe-close", { center: { lat: 50, lng: 10 }, altitude: 0.5 });
// The poles, where all the lines meet: the hours make a ring round them.
await shot("north-pole", { center: { lat: 89, lng: 10 }, altitude: 2 });
await shot("south-pole", { center: { lat: -89, lng: 10 }, altitude: 2 });
await shot("svalbard-close", { center: { lat: 78, lng: 16 }, altitude: 0.5 });
// Zoomed all the way out over the north: a small globe, where the hours still need room.
await shot("north-zoomed-out", { center: { lat: 70, lng: 10 }, altitude: 4 });

// Noon UTC in mid-February: the sun runs slow, so the noon line is about 3.6° east of
// Greenwich, and the midnight line is near the date line.
const noonLng = await page.evaluate(() => {
  const date = new Date("2026-02-11T12:00:00Z");
  window.__store.getState().setSkyTime(date);
  return window.__app.subsolarPoint(date).lng;
});
log("noon line at", noonLng.toFixed(1));
await shot("february-noon-utc", { center: { lat: 20, lng: 0 }, altitude: 2 });
await page.evaluate(() => window.__store.getState().resetSkyTime());

await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await shot("flat-default", null);
await shot("flat-europe", { center: { lat: 48, lng: 10 }, altitude: 0.5 });

await page
  .getByRole("button", { name: /english/i })
  .click()
  .catch(() => log("language", "no button"));
await shot("flat-europe-en", null, 2500);

await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await page.setViewportSize({ width: 1920, height: 1080 });
await shot("globe-1080", { center: { lat: 30, lng: 10 }, altitude: 2.5 }, 2500);

// The right dock open, with all nine switches, on the small screen.
await page.setViewportSize({ width: 1280, height: 720 });
await page.evaluate(() => window.__store.getState().setDockOpen("right", true));
await shot("dock-720", null, 1000);

log("errors", errors.length ? errors : "none");
await browser.close();
if (errors.length) process.exit(1);
