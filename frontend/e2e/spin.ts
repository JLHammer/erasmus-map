// When the idle spin runs (lib/camera/idleSpin.ts): starting 10 s after the last touch, held
// while a location is expanded (until its button is tapped), going on through the DA/EN toggle (tapped and dragged),
// and through the 2D/3D toggle too unless it's let go on the other view. The spin
// itself and its button are checked in dock.ts, its latitude in sky.ts.
import type { Locator } from "playwright-core";

import {
  boxOf,
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
  TIMING,
  viewToggle,
  waitForSwitch,
  type TouchType,
} from "./common.ts";

const browser = await launch();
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
check(
  `no turn in the first ${(TIMING.idleSpinMs - 1000) / 1000} s`,
  !(await turns(TIMING.idleSpinMs - 1000)),
);
await page.waitForTimeout(1500);
check(`turns after ${(TIMING.idleSpinMs + 500) / 1000} s`, await turns());

// Only a touch on the scene stops it: not the zoom buttons or their reset, nor a
// panel's button. Nor a tap on the scene that closes a panel: the next one does.
const creditsOpen = () => page.evaluate(() => window.__store.getState().creditsOpen);
await page.getByRole("button", { name: /^(zoom ind|zoom in)$/i }).tap();
checkThat("zoom button tapped: turns", await turns(), true);
await page.getByRole("button", { name: /^(nulstil zoom|reset zoom)$/i }).tap();
checkThat("zoom reset tapped: turns", await turns(), true);
await page.getByRole("button", { name: /^(kreditering|credits)$/i }).tap();
checkThat("credits opened: turns", [await turns(), await creditsOpen()], [true, true]);
await page.touchscreen.tap(960, 300);
checkThat("scene tap closing credits: turns", [await turns(), await creditsOpen()], [true, false]);
await page.touchscreen.tap(960, 300);
checkThat("next scene tap: turns", await turns(), false);
// The debug panel the same way.
const debugPanel = page.locator("#debug-panel");
await leaveAlone();
await page.getByRole("button", { name: /^(debugtilstand|debug mode)$/i }).tap();
checkThat("debug opened: turns", [await turns(), await debugPanel.isVisible()], [true, true]);
await page.touchscreen.tap(960, 300);
checkThat(
  "scene tap closing debug: turns",
  [await turns(), await debugPanel.isVisible()],
  [true, false],
);
await page.touchscreen.tap(960, 300);
checkThat("next scene tap: turns", await turns(), false);

const id = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await leaveAlone();
checkThat("turns with a location expanded", await turns(3000), false);
// Its button offers to turn it, and a tap collapses the location and turns it.
const spinButton = page.locator("[data-spin]");
checkThat(
  "spin button with a location expanded",
  await spinButton.getAttribute("aria-checked"),
  "false",
);
await spinButton.tap();
checkThat(
  "spin button tapped: collapses and turns",
  [
    await page.evaluate(() => window.__store.getState().expandedLocationIds.length),
    await turns(1500),
  ],
  [0, true],
);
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
  check(`${name}: turns while tapped`, await turns());
  await touch("touchEnd");
  checkThat(
    `${name}: turns after the tap`,
    [await turns(), await htmlLang()],
    [true, name.toLowerCase()],
  );
}
await touch("touchStart", await pointOn(language, 0.25));
await touch("touchMove", await pointOn(language, 0.75));
checkThat("DA/EN dragged: turns", await turns(), true);
await touch("touchEnd");
checkThat("DA/EN let go: turns", [await turns(), await htmlLang()], [true, "en"]);

const view = viewToggle(page);
const mapView = () => page.evaluate(() => window.__store.getState().view);
await leaveAlone();
checkThat("2D/3D: turns before", await turns(), true);
// Dragged short of the other side, or over it and back: it never stops turning.
await touch("touchStart", await pointOn(view, 0.75));
checkThat("2D/3D held: turns", await turns(), true);
await touch("touchMove", await pointOn(view, 0.6));
checkThat("2D/3D dragged: turns", await turns(), true);
await touch("touchEnd");
checkThat("2D/3D let go on 3D: turns", [await turns(), await mapView()], [true, "globe"]);
await touch("touchStart", await pointOn(view, 0.75));
await touch("touchMove", await pointOn(view, 0.1));
checkThat("2D/3D dragged over 2D: turns", [await turns(), await mapView()], [true, "globe"]);
await touch("touchMove", await pointOn(view, 0.75));
await touch("touchEnd");
checkThat("2D/3D back and let go: turns", [await turns(), await mapView()], [true, "globe"]);
const on3d = await pointOn(view, 0.75);
await page.touchscreen.tap(on3d.x, on3d.y);
checkThat("tap on 3D, already on: turns", [await turns(), await mapView()], [true, "globe"]);

// Dragged to 2D: turning until it's let go there, then the switch starts.
await leaveAlone();
await touch("touchStart", await pointOn(view, 0.75));
await touch("touchMove", await pointOn(view, 0.1));
checkThat("2D/3D dragged to 2D: turns", [await turns(), await mapView()], [true, "globe"]);
const before = await lng();
await touch("touchEnd");
await waitForSwitch(page);
// The map opens around where the globe had turned to.
const opened = await page.evaluate(() => window.__store.getState().centralMeridian);
log("2D/3D let go on 2D", { before, opened });
checkThat("2D/3D let go on 2D: switched", await mapView(), "flat");
check("opens around where it had turned to", Math.abs(opened - before) < 1, { before, opened });
checkThat("no turn on the flat map", await lng(), opened);

// A touch on the flat map, then a tap back to 3D: the spin carries on straight away
// once the globe has folded back, without the usual 10 s wait.
await page.touchscreen.tap(960, 300);
const to3d = await pointOn(view, 0.75);
await page.touchscreen.tap(to3d.x, to3d.y);
await waitForSwitch(page);
checkThat("tapped to 3D: turns at once", [await turns(), await mapView()], [true, "globe"]);
// The next touch brings the usual wait back.
await page.touchscreen.tap(960, 300);
checkThat("touched on 3D: turns", await turns(), false);
// A tap on 2D: turning while the finger is down.
await leaveAlone();
await page.waitForTimeout(300);
await touch("touchStart", await pointOn(view, 0.25));
checkThat("tap on 2D, finger down: turns", [await turns(), await mapView()], [true, "globe"]);
await touch("touchEnd");
await waitForSwitch(page);
checkThat("tap on 2D, ended", await mapView(), "flat");

checkNoErrors(errors);
await finish(browser);
