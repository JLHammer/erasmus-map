// The 2D/3D toggle with touch: a tap, a quick double tap that reverses mid-switch, a tap
// on the side that's already on, dragging the knob, and the toggle's label. Prints the
// store's state after each step and saves screenshots.
import {
  boxOf,
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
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

checkThat("start: label", await button.getAttribute("aria-label"), "Skift til 2D-visning");
checkThat("start: state", await state(), { view: "globe", morph: 0, expanded: [] });
await page.screenshot({ path: `${OUT}/t1-globe.png` });

// Expand a location first, to check that tapping the button doesn't count as a
// tap on the empty map.
const first = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), first);
checkThat("expanded", (await state()).expanded, [first]);
await switchToggle(button, { touch: true });
await page.waitForTimeout(700);
const mid = await state();
check(
  "tap: mid-switch, keeping the location",
  mid.view === "flat" && mid.morph > 0 && mid.morph < 1 && mid.expanded[0] === first,
  mid,
);
await waitForSwitch(page);
checkThat("tap: done", await state(), { view: "flat", morph: 1, expanded: [first] });
checkThat("label", await button.getAttribute("aria-label"), "Skift til 3D-visning");
await page.screenshot({ path: `${OUT}/t2-flat.png` });

// Tap twice: the second tap, once the switch is under way, reverses it.
await switchToggle(button, { touch: true });
await page.waitForFunction(() => window.__store.getState().morphProgress < 0.7);
const before = await state();
await switchToggle(button, { touch: true });
await page.waitForTimeout(300);
const reversed = await state();
check(
  "reverse: turns back to the flat map",
  before.view === "globe" && reversed.view === "flat" && reversed.morph > before.morph,
  [before, reversed],
);
await waitForSwitch(page);
checkThat("reverse: settled", await state(), { view: "flat", morph: 1, expanded: [first] });
await switchToggle(button, { touch: true });
await waitForSwitch(page);
checkThat("back to globe", await state(), { view: "globe", morph: 0, expanded: [first] });
checkThat(
  "back on the globe: label",
  await button.getAttribute("aria-label"),
  "Skift til 2D-visning",
);
await page.screenshot({ path: `${OUT}/t3-globe-again.png` });

// A tap on the side that's already on (3D, on the right) does nothing.
const box = await boxOf(button);
await button.tap({ position: { x: box.width * 0.75, y: box.height / 2 } });
checkThat("tap on 3D, already on", (await state()).view, "globe");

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
/** The knob at either end: on the 2D side (left) and the 3D side (right). */
const KNOB = { flat: 0, globe: 44 } as const;
/**
 * Drags from `from` through `stops`: the view must not change on the way, only once it's
 * let go, to `endsOn`.
 */
async function drag(name: string, endsOn: "globe" | "flat", from: number, ...stops: number[]) {
  const startView = (await state()).view;
  await touch("touchStart", from);
  const seen: { at: number; knob: number; view: string }[] = [];
  for (const stop of stops) {
    await touch("touchMove", stop);
    await page.waitForTimeout(400);
    seen.push({ at: stop, knob: await knobX(), view: (await state()).view });
  }
  await touch("touchEnd");
  await page.waitForTimeout(600);
  check(
    `${name}: the view waits`,
    seen.every((step) => step.view === startView),
    seen,
  );
  checkThat(
    `${name}: let go`,
    { knob: await knobX(), view: (await state()).view },
    { knob: KNOB[endsOn], view: endsOn },
  );
}
await drag("drag short of halfway", "globe", 0.75, 0.6);
await drag("drag past halfway, out of it", "flat", 0.75, 0.6, 0.4, 0.1, -2);
await drag("drag over and back", "flat", 0.25, 0.6, 0.25);
await drag("drag back to 3D", "globe", 0.25, 0.8, 3);

// From the keyboard, Enter switches whichever side is on.
await button.focus();
await page.keyboard.press("Enter");
checkThat("Enter", (await state()).view, "flat");

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
