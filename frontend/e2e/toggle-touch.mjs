// The 2D/3D button with touch: a tap, a quick double tap that reverses mid-switch,
// and the button's label. Prints the store's state after each step and saves screenshots.
import {
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  viewToggle,
  waitForSwitch,
} from "./common.mjs";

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
const first = await page.evaluate(() => window.__locations[0]._id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), first);
log("expanded", (await state()).expanded);
await button.tap();
await page.waitForTimeout(700);
log("tap: mid-switch", await state());
await waitForSwitch(page);
log("tap: done", await state());
log("label", await button.getAttribute("aria-label"));
await page.screenshot({ path: `${OUT}/t2-flat.png` });

// Tap twice: the second tap, once the switch is under way, reverses it.
await button.tap();
await page.waitForFunction(() => window.__store.getState().morphProgress < 0.7);
const before = await state();
await button.tap();
await page.waitForTimeout(300);
log("reverse: before / after", [before, await state()]);
await waitForSwitch(page);
log("reverse: settled", await state());
await button.tap();
await waitForSwitch(page);
log("back to globe", await state());
log("label", await button.getAttribute("aria-label"));
await page.screenshot({ path: `${OUT}/t3-globe-again.png` });

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
