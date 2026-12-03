// The + and − zoom buttons with touch: one tap each way, quick taps that add up, the
// limits greying a button out, holding a button down, the flat map, and the keyboard.
// The reset button between them, back to the default zoom: greyed out there, gliding
// back on the globe and the flat map, and jumping with reduced motion.
// Prints the store's altitude after each step and saves screenshots.
import {
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("zoom-buttons");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

const state = () =>
  page.evaluate(() => {
    const s = window.__store.getState();
    return { altitude: +s.altitude.toFixed(3) };
  });
/**
 * Waits until the zoom has stopped: the altitude the same over a second and a half.
 * That long, as without a GPU frames can come a quarter of a second or more apart.
 */
async function landed() {
  let last = NaN;
  for (let i = 0; i < 40; i++) {
    const { altitude } = await state();
    if (altitude === last) return;
    last = altitude;
    await page.waitForTimeout(1500);
  }
  throw new Error("the zoom never stopped");
}
/** Waits until the zoom lands on `altitude`, where a tap or a limit should leave it. */
const reach = (altitude: number) =>
  page.waitForFunction((a) => Math.abs(window.__store.getState().altitude - a) < 1e-3, altitude, {
    timeout: 30000,
  });
const zoomIn = page.getByRole("button", { name: /Zoom (ind|in)$/ });
const zoomOut = page.getByRole("button", { name: /Zoom (ud|out)$/ });
const zoomReset = page.getByRole("button", { name: /^(Nulstil zoom|Reset zoom)$/ });
const disabled = async () => ({
  in: await zoomIn.getAttribute("aria-disabled"),
  out: await zoomOut.getAttribute("aria-disabled"),
  reset: await zoomReset.getAttribute("aria-disabled"),
});

log("start", await state());
log("start: disabled", await disabled());
await page.screenshot({ path: `${OUT}/z1-start.png` });

await zoomIn.tap();
await reach(1);
log("tap +: one step", await state());
await page.screenshot({ path: `${OUT}/z2-in.png` });

await zoomOut.tap();
await reach(2);
log("tap −: one step back", await state());

// Three quick taps add up, to 2 / 8, which the limit (0.3) stops short of.
for (let i = 0; i < 3; i++) await zoomIn.tap();
await reach(0.3);
await landed();
log("3 quick +: landed (at the limit?)", await state());
log("disabled", await disabled());
await page.screenshot({ path: `${OUT}/z3-closest.png` });

// A tap on a greyed-out button does nothing. Forced: Playwright won't tap an aria-disabled button.
await zoomIn.tap({ force: true });
await page.waitForTimeout(300);
log("tap + at limit", await state());

// Four steps out from the closest reach the furthest, so − greys out after them.
for (let i = 0; i < 4; i++) await zoomOut.tap();
await reach(4);
await landed();
log("4 quick −: furthest", await state());
log("disabled", await disabled());

// Held down, + zooms in on its own until let go, and the release isn't also a tap.
// With the mouse: Playwright's touchscreen can only tap.
await zoomIn.tap();
await reach(2);
await landed();
const before = await state();
const box = await zoomIn.boundingBox();
if (!box) throw new Error("no + button");
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
// No wait before it starts: it has moved by the first frame or two.
await page.waitForFunction((a) => window.__store.getState().altitude < a, before.altitude, {
  timeout: 5000,
});
log("hold +: moving", await state());
await page.waitForTimeout(900);
log("hold +: 1 s (zooming)", await state());
await page.screenshot({ path: `${OUT}/z4-held.png` });
await page.mouse.up();
const letGo = await state();
await landed();
log("hold +: before / let go / stopped (right there)", [before, letGo, await state()]);

// Held to the limit, + greys out and stops there. Waits for it: frames are slow without a GPU.
await page.mouse.down();
await page.waitForFunction(
  () => document.querySelector('[aria-label^="Zoom i"]')?.getAttribute("aria-disabled") === "true",
  null,
  { timeout: 30000 },
);
await page.waitForTimeout(300);
await page.mouse.up();
log("hold + to the limit", await state());
log("disabled", await disabled());

// The reset button glides back to the default zoom, and greys out there.
await zoomReset.tap();
await page.waitForTimeout(100);
log("reset: gliding (between the limit and 2)", await state());
await reach(2);
await landed();
log("reset: back at the default", await state());
log("disabled", await disabled());

// On the flat map, with its own limits.
await switchToggle(viewToggle(page), { touch: true });
await waitForSwitch(page);
log("flat: start", await state());
log("flat: disabled", await disabled());
await zoomIn.tap();
await landed();
log("flat: tap +", await state());
await page.screenshot({ path: `${OUT}/z5-flat-in.png` });

// From the keyboard.
await zoomOut.focus();
await page.keyboard.press("Enter");
await landed();
log("flat: Enter on −", await state());
await page.screenshot({ path: `${OUT}/z6-focus.png` });
await zoomReset.tap();
await landed();
log("flat: reset", await state());
log("flat: disabled", await disabled());

// With reduced motion a tap jumps a step at once, and a hold zooms on after a moment.
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", true));
const reducedStart = (await state()).altitude;
await zoomIn.tap();
log("reduced: tap + (jumped at once)", [reducedStart, await state()]);
await landed();
log("reduced: tap + settled (no drift)", await state());
// − this time: the tap left it at the closest zoom.
const held = await zoomOut.boundingBox();
if (!held) throw new Error("no − button");
await page.mouse.move(held.x + held.width / 2, held.y + held.height / 2);
await page.mouse.down();
const jumped = await state();
await page.waitForTimeout(1500);
const zooming = await state();
await page.mouse.up();
const releasedAt = await state();
await landed();
log("reduced: hold − (jump / held / let go / stopped dead)", [
  jumped,
  zooming,
  releasedAt,
  await state(),
]);
const beforeReset = await state();
await zoomReset.tap();
log("reduced: reset (jumped)", [beforeReset, await state()]);
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", false));

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
