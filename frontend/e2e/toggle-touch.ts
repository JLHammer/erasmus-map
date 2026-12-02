// The 2D/3D toggle with touch: a tap, a quick double tap that reverses mid-switch, a tap
// on the side that's already on, dragging the knob, and the toggle's label. Prints the
// store's state after each step and saves screenshots.
import {
  boxOf,
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
  waitForSwitch,
  type TouchType,
} from "./common.ts";

const OUT = outDir("toggle-touch");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

const state = () =>
  page.evaluate(() => {
    const s = window.__store.getState();
    return { view: s.view, morph: +s.morphProgress.toFixed(2), expanded: s.expandedLocationIds };
  });
const button = viewToggle(page);

log("start: label", await button.getAttribute("aria-label"));
log("start: state", await state());
await page.screenshot({ path: `${OUT}/t1-globe.png` });

// Expand a location first, to check that tapping the button doesn't count as a
// tap on the empty map.
const first = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), first);
log("expanded", (await state()).expanded);
await switchToggle(button, { touch: true });
await page.waitForTimeout(700);
log("tap: mid-switch", await state());
await waitForSwitch(page);
log("tap: done", await state());
log("label", await button.getAttribute("aria-label"));
await page.screenshot({ path: `${OUT}/t2-flat.png` });

// Tap twice: the second tap, once the switch is under way, reverses it.
await switchToggle(button, { touch: true });
await page.waitForFunction(() => window.__store.getState().morphProgress < 0.7);
const before = await state();
await switchToggle(button, { touch: true });
await page.waitForTimeout(300);
log("reverse: before / after", [before, await state()]);
await waitForSwitch(page);
log("reverse: settled", await state());
await switchToggle(button, { touch: true });
await waitForSwitch(page);
log("back to globe", await state());
log("label", await button.getAttribute("aria-label"));
await page.screenshot({ path: `${OUT}/t3-globe-again.png` });

// A tap on the side that's already on (3D, on the right) does nothing.
const box = await boxOf(button);
await button.tap({ position: { x: box.width * 0.75, y: box.height / 2 } });
log("tap on 3D, already on", (await state()).view);

// Drags the knob with one finger, to each fraction of the toggle's width in turn. The view
// should only switch when the finger lets go.
const cdp = await page.context().newCDPSession(page);
const knobX = () =>
  button.evaluate((el) => {
    if (!el.firstElementChild) throw new Error("No knob in the 2D/3D toggle");
    return Math.round(new DOMMatrix(getComputedStyle(el.firstElementChild).transform).e);
  });
const touch = (type: TouchType, fraction?: number) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints:
      fraction === undefined
        ? []
        : [{ x: box.x + box.width * fraction, y: box.y + box.height / 2 }],
  });
async function drag(name: string, from: number, ...stops: number[]) {
  await touch("touchStart", from);
  const seen: { at: number; knob: number; view: string }[] = [];
  for (const stop of stops) {
    await touch("touchMove", stop);
    await page.waitForTimeout(400);
    seen.push({ at: stop, knob: await knobX(), view: (await state()).view });
  }
  await touch("touchEnd");
  await page.waitForTimeout(600);
  log(name, seen);
  log(`${name}: let go`, { knob: await knobX(), view: (await state()).view });
}
await drag("drag short of halfway", 0.75, 0.6);
await drag("drag past halfway, out of it", 0.75, 0.6, 0.4, 0.1, -2);
await drag("drag over and back", 0.25, 0.6, 0.25);
await drag("drag back to 3D", 0.25, 0.8, 3);

// From the keyboard, Enter switches whichever side is on.
await button.focus();
await page.keyboard.press("Enter");
log("Enter", (await state()).view);

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
