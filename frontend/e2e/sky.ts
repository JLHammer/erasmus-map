// The sun and the moon behind the globe (scene/effects/Sun.tsx and Moon.tsx): shifts
// the browser's clock to a few dates and turns the globe so one of them stands just
// above it, with the moon in several phases, then hides each with its setting, checks
// that they're gone on the flat map, and lets the idle spin ease to the latitude that
// shows the sun (spinLatitude in lib/camera/idleSpin.ts). Pass a folder as the first argument
// to save the screenshots elsewhere.
import type { Page } from "playwright-core";

import type { KeyOfKind } from "../src/lib/overlay/settings.ts";
import type { LatLng } from "../src/types/geo.ts";
import {
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
  outDir,
  shiftClock,
  waitForSwitch,
} from "./common.ts";

type Body = "sun" | "moon";

declare global {
  interface Window {
    /** Where on the earth the sun or the moon is right overhead (lib/sky/sun.ts, lib/sky/moon.ts). */
    __pointBelow: Record<Body, (date: Date) => LatLng>;
    /**
     * Turns the globe so the sun or the moon stands `above` degrees above it, `aside` to
     * the side.
     */
    __lookAt: (body: Body, above?: number, aside?: number) => void;
  }
}

const OUT = outDir("sky");
const browser = await launch();

/** Opens the map with the clock shifted to `time`. */
async function openAt(time: string) {
  const page = await (
    await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  ).newPage();
  const errors = collectErrors(page);
  await shiftClock(page, time);
  await openMap(page, 4000, { spin: true });
  await page.evaluate(() => {
    const { subsolarPoint, sublunarPoint } = window.__app;
    window.__pointBelow = { sun: subsolarPoint, moon: sublunarPoint };
    // Turns the globe so the sun or moon stands `above` degrees above its middle, or
    // with `aside`, that many degrees of longitude to the side.
    window.__lookAt = (body, above = 20, aside = 0) => {
      const { lat, lng } = window.__pointBelow[body](new Date());
      const opposite = ((lng + aside + 360) % 360) - 180;
      window.__store.setState({ center: { lat: above - lat, lng: opposite } });
    };
  });
  return { page, errors };
}

const shot = (page: Page, name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

const VIEWS = [
  ["sun-december", "2026-12-21T12:00:00Z", "sun"],
  ["sun-march", "2027-03-20T12:00:00Z", "sun"],
  ["sun-june", "2027-06-21T12:00:00Z", "sun"],
  ["moon-full", "2026-11-24T15:00:00Z", "moon"],
  ["moon-half", "2026-12-17T06:00:00Z", "moon"],
  ["moon-crescent", "2026-12-12T18:00:00Z", "moon"],
] as const;
for (const [name, time, body] of VIEWS) {
  const { page, errors } = await openAt(time);
  await page.evaluate((body) => window.__lookAt(body), body);
  await page.waitForTimeout(800);
  await shot(page, name);
  await page.evaluate((body) => window.__lookAt(body, 0, 28), body);
  await page.waitForTimeout(500);
  await shot(page, `${name}-aside`);
  checkThat(`${name}: no console errors`, errors, []);
  await page.context().close();
}

// Side by side with the globe: the sun, its settings, and the flat map.
const { page, errors } = await openAt("2027-03-20T12:00:00Z");
const setting = (key: KeyOfKind<"switch">, on: boolean) =>
  page.evaluate(([key, on]) => window.__settings.getState().setSetting(key, on), [
    key,
    on,
  ] as const);
// How many pixels differ clearly between two screenshots. A few always do a little,
// as the clock ticks and the sky turns.
const picture = async () => (await page.screenshot()).toString("base64");
const changed = (a: string, b: string) =>
  page.evaluate(
    async (pngs) => {
      const [p, q] = await Promise.all(
        pngs.map(async (png) => {
          const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
          const bitmap = await createImageBitmap(blob);
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          if (!context) throw new Error("No 2D canvas to compare the screenshots on");
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      if (!p || !q) throw new Error("Two screenshots to compare");
      let count = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i]! - q[i]!) > 12) count++; // same size
      return count;
    },
    [a, b],
  );
/** Pixels changed by waiting (the control), by hiding the settings, and by showing them again. */
async function hide(keys: KeyOfKind<"switch">[]) {
  const before = await picture();
  await page.waitForTimeout(300);
  const control = await picture();
  for (const key of keys) await setting(key, false);
  // Longer than the fade (lib/map/fade.ts).
  await page.waitForTimeout(500);
  const hidden = await picture();
  for (const key of keys) await setting(key, true);
  await page.waitForTimeout(500);
  return {
    waiting: await changed(before, control),
    hidden: await changed(control, hidden),
    shownAgain: await changed(control, await picture()),
  };
}
/**
 * Checks that hiding a layer changed the picture clearly more than waiting did, and that
 * showing it again brought most of it back.
 */
const checkHidden = (label: string, pixels: Awaited<ReturnType<typeof hide>>) =>
  check(
    `${label}: hiding it shows, and showing it brings it back`,
    pixels.hidden > Math.max(100, 5 * pixels.waiting) && pixels.shownAgain < pixels.hidden / 2,
    pixels,
  );
// The globe has to hold still. Each body is looked at from the side, where it stands in
// open sky: straight above the globe it only peeks out at the top, under the clock.
await setting("idleSpin", false);
for (const body of ["sun", "moon"] as const) {
  await page.evaluate((body) => window.__lookAt(body, 0, 28), body);
  await page.waitForTimeout(500);
  await shot(page, `hide-${body}`);
  checkHidden(body, await hide([body]));
}
await page.evaluate(() => window.__lookAt("sun"));
await page.evaluate(() => window.__store.getState().toggleView());
await waitForSwitch(page);
await page.waitForTimeout(300);
await shot(page, "flat");
// They aren't drawn on the flat map: hiding them changes no more than the waiting does.
const flatPixels = await hide(["sun", "moon"]);
check(
  "flat map: no sun or moon to hide",
  flatPixels.hidden <= Math.max(100, 5 * flatPixels.waiting),
  flatPixels,
);
checkNoErrors(errors);
await page.context().close();

// The idle spin, in three seasons: from Aalborg to the latitude that shows the sun.
for (const time of ["2026-12-21T12:00:00Z", "2027-03-20T12:00:00Z", "2027-06-21T12:00:00Z"]) {
  const { page, errors } = await openAt(time);
  const center = () => page.evaluate(() => window.__store.getState().center);
  await page.evaluate(() =>
    window.__store.setState({
      lastTouchAt: performance.now() - 40_000,
      sceneTouchAt: performance.now() - 40_000,
    }),
  );
  const lats = [];
  for (let i = 0; i < 7; i++) {
    lats.push(Math.round((await center()).lat * 10) / 10);
    await page.waitForTimeout(2000);
  }
  log(`spin ${time.slice(0, 10)}: latitude`, lats);
  check(`spin ${time.slice(0, 10)}: leaves Aalborg's latitude`, lats.at(-1) !== lats[0], lats);
  // A touch stops it where it is.
  await page.mouse.click(960, 500);
  const stopped = await center();
  await page.waitForTimeout(1000);
  checkThat("a touch stops it dead", await center(), stopped);
  checkNoErrors(errors);
  await page.context().close();
}

console.log(`Screenshots in ${OUT}`);
await finish(browser);
