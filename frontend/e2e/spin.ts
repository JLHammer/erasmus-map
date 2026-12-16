// When the idle spin runs (lib/camera/idleSpin.ts): starting 10 s after the last touch, held
// while a location is expanded (until its button is tapped), going on through the DA/EN toggle (tapped and dragged),
// and through the 2D/3D toggle too unless it's let go on the other view. The spin
// itself and its button are checked in dock.ts, its latitude in sky.ts.
import type { Locator } from "playwright-core";

import {
  boxOf,
  collectErrors,
  launch,
  log,
  openMap,
  TIMING,
  viewToggle,
  waitForSwitch,
  type TouchType,
} from "./common.ts";

// The real GPU: the spin steps with the frames.
const browser = await launch({ gpu: true });
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true })
).newPage();
const errors = collectErrors(page);
await openMap(page, 3000, { spin: true });

const lng = () => page.evaluate(() => window.__store.getState().center.lng);
/** Whether the globe turns over the next `ms`. */
const turns = async (ms = 600) => {
  const before = await lng();
  await page.waitForTimeout(ms);
  return (await lng()) !== before;
};
// Pretends the screen was left alone, past the spin's delay but not the reset's, so
// the spin starts at once.
const leaveAlone = () =>
  page.evaluate(
    (ms) =>
      window.__store.setState({
        lastTouchAt: performance.now() - ms,
        sceneTouchAt: performance.now() - ms,
      }),
    (TIMING.idleSpinMs + TIMING.idleResetMs) / 2,
  );
const cdp = await page.context().newCDPSession(page);
const touch = (type: TouchType, point?: { x: number; y: number }) =>
  cdp.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
/** A point on a toggle, at a fraction of its width. */
const pointOn = async (toggle: Locator, fraction: number) => {
  const box = await boxOf(toggle);
  return { x: box.x + box.width * fraction, y: box.y + box.height / 2 };
};

await page.touchscreen.tap(960, 300);
log(
  `turns in the first ${(TIMING.idleSpinMs - 1000) / 1000} s`,
  await turns(TIMING.idleSpinMs - 1000),
);
await page.waitForTimeout(1500);
log(`turns after ${(TIMING.idleSpinMs + 500) / 1000} s`, await turns());

// Only a touch on the scene stops it: not the zoom buttons or their reset, nor a
// panel's button. Nor a tap on the scene that closes a panel: the next one does.
const creditsOpen = () => page.evaluate(() => window.__store.getState().creditsOpen);
await page.getByRole("button", { name: /^(zoom ind|zoom in)$/i }).tap();
log("zoom button tapped: turns", await turns());
await page.getByRole("button", { name: /^(nulstil zoom|reset zoom)$/i }).tap();
log("zoom reset tapped: turns", await turns());
await page.getByRole("button", { name: /^(kreditering|credits)$/i }).tap();
log("credits opened: turns", [await turns(), await creditsOpen()]);
await page.touchscreen.tap(960, 300);
log("scene tap closing credits: turns", [await turns(), await creditsOpen()]);
await page.touchscreen.tap(960, 300);
log("next scene tap: turns", await turns());
// The debug panel the same way.
const debugPanel = page.locator("#debug-panel");
await leaveAlone();
await page.getByRole("button", { name: /^(debugtilstand|debug mode)$/i }).tap();
log("debug opened: turns", [await turns(), await debugPanel.isVisible()]);
await page.touchscreen.tap(960, 300);
log("scene tap closing debug: turns", [await turns(), await debugPanel.isVisible()]);
await page.touchscreen.tap(960, 300);
log("next scene tap: turns", await turns());

const id = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await leaveAlone();
log("turns with a location expanded", await turns(3000));
// Its button offers to turn it, and a tap collapses the location and turns it.
const spinButton = page.locator("[data-spin]");
log("spin button with a location expanded", await spinButton.getAttribute("aria-checked"));
await spinButton.tap();
log("spin button tapped: collapses and turns", [
  await page.evaluate(() => window.__store.getState().expandedLocationIds.length),
  await turns(1500),
]);
await page.touchscreen.tap(960, 300);
await page.waitForTimeout(1500);

const language = page.getByRole("button", { name: /Switch to English|Skift til dansk/ });
const htmlLang = () => page.evaluate(() => document.documentElement.lang);
await leaveAlone();
for (const [name, fraction] of [
  ["EN", 0.75],
  ["DA", 0.25],
] as const) {
  await touch("touchStart", await pointOn(language, fraction));
  log(`${name}: turns while tapped`, await turns());
  await touch("touchEnd");
  log(`${name}: turns after the tap`, [await turns(), await htmlLang()]);
}
await touch("touchStart", await pointOn(language, 0.25));
await touch("touchMove", await pointOn(language, 0.75));
log("DA/EN dragged: turns", await turns());
await touch("touchEnd");
log("DA/EN let go: turns", [await turns(), await htmlLang()]);

const view = viewToggle(page);
const mapView = () => page.evaluate(() => window.__store.getState().view);
await leaveAlone();
log("2D/3D: turns before", await turns());
// Dragged short of the other side, or over it and back: it never stops turning.
await touch("touchStart", await pointOn(view, 0.75));
log("2D/3D held: turns", await turns());
await touch("touchMove", await pointOn(view, 0.6));
log("2D/3D dragged: turns", await turns());
await touch("touchEnd");
log("2D/3D let go on 3D: turns", [await turns(), await mapView()]);
await touch("touchStart", await pointOn(view, 0.75));
await touch("touchMove", await pointOn(view, 0.1));
log("2D/3D dragged over 2D: turns", [await turns(), await mapView()]);
await touch("touchMove", await pointOn(view, 0.75));
await touch("touchEnd");
log("2D/3D back and let go: turns", [await turns(), await mapView()]);
const on3d = await pointOn(view, 0.75);
await page.touchscreen.tap(on3d.x, on3d.y);
log("tap on 3D, already on: turns", [await turns(), await mapView()]);

// Dragged to 2D: turning until it's let go there, then the switch starts.
await leaveAlone();
await touch("touchStart", await pointOn(view, 0.75));
await touch("touchMove", await pointOn(view, 0.1));
log("2D/3D dragged to 2D: turns", [await turns(), await mapView()]);
const before = await lng();
await touch("touchEnd");
await waitForSwitch(page);
// The map opens around where the globe had turned to.
const opened = await page.evaluate(() => window.__store.getState().centralMeridian);
log("2D/3D let go on 2D", { view: await mapView(), before, opened, after: await lng() });

// A touch on the flat map, then a tap back to 3D: the spin carries on straight away
// once the globe has folded back, without the usual 10 s wait.
await page.touchscreen.tap(960, 300);
const to3d = await pointOn(view, 0.75);
await page.touchscreen.tap(to3d.x, to3d.y);
await waitForSwitch(page);
log("tapped to 3D: turns at once", [await turns(), await mapView()]);
// The next touch brings the usual wait back.
await page.touchscreen.tap(960, 300);
log("touched on 3D: turns", await turns());
// A tap on 2D: turning while the finger is down.
await leaveAlone();
await page.waitForTimeout(300);
await touch("touchStart", await pointOn(view, 0.25));
log("tap on 2D, finger down: turns", [await turns(), await mapView()]);
await touch("touchEnd");
await waitForSwitch(page);
log("tap on 2D, ended", await mapView());

log("console errors", errors);
await browser.close();
