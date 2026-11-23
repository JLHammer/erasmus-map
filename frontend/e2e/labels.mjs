// Place names (scene/Labels.tsx): the default globe, zoomed in over Europe, the far
// side, the flat map and English. Saves a screenshot of each to compare by eye.
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.mjs";

const OUT = outDir("labels");
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

/** Moves the camera straight to a spot, stopping any flick or flight. */
const moveCamera = (camera) =>
  page.evaluate(
    (camera) =>
      window.__store.setState({ ...camera, flickVelocity: { x: 0, y: 0 }, returnTo: null }),
    camera,
  );

async function shot(name, camera, settleMs = 1500) {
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

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
