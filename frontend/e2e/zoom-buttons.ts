// The + and − zoom buttons with touch: one tap each way, quick taps that add up, the
// limits greying a button out, holding a button down, the flat map, and the keyboard.
// The reset button between them, back to the default zoom: greyed out there, gliding
// back on the globe and the flat map, and jumping with reduced motion.
// Checks the store's altitude after each step and saves screenshots.
import {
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

const near = (a: number, b: number, tolerance = 0.02) => Math.abs(a - b) <= tolerance;
const NONE = { in: "false", out: "false" };
checkThat("start", await state(), { altitude: 2 });
checkThat("start: disabled", await disabled(), { ...NONE, reset: "true" });
await page.screenshot({ path: `${OUT}/z1-start.png` });

await zoomIn.tap();
await reach(1);
checkThat("tap +: one step", await state(), { altitude: 1 });
await page.screenshot({ path: `${OUT}/z2-in.png` });

await zoomOut.tap();
await reach(2);
checkThat("tap −: one step back", await state(), { altitude: 2 });

// Three quick taps add up, to 2 / 8, which the limit (0.3) stops short of.
for (let i = 0; i < 3; i++) await zoomIn.tap();
await reach(0.3);
await landed();
checkThat("3 quick +: landed at the limit", await state(), { altitude: 0.3 });
checkThat("at the closest: + greyed out", await disabled(), {
  in: "true",
  out: "false",
  reset: "false",
});
await page.screenshot({ path: `${OUT}/z3-closest.png` });

// A tap on a greyed-out button does nothing. Forced: Playwright won't tap an aria-disabled button.
await zoomIn.tap({ force: true });
await page.waitForTimeout(300);
checkThat("tap + at the limit does nothing", await state(), { altitude: 0.3 });

// Four steps out from the closest reach the furthest, so − greys out after them.
for (let i = 0; i < 4; i++) await zoomOut.tap();
await reach(4);
await landed();
checkThat("4 quick −: furthest", await state(), { altitude: 4 });
checkThat("at the furthest: − greyed out", await disabled(), {
  in: "false",
  out: "true",
  reset: "false",
});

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
await page.waitForTimeout(900);
const heldFor1s = (await state()).altitude;
check("hold +: still zooming in after 1 s", heldFor1s < 1.5 && heldFor1s > 0.3, heldFor1s);
await page.screenshot({ path: `${OUT}/z4-held.png` });
await page.mouse.up();
const letGo = await state();
await landed();
const stopped = (await state()).altitude;
check(
  "hold +: stops right where it was let go",
  stopped <= letGo.altitude && near(stopped, letGo.altitude, 0.05),
  [before.altitude, letGo.altitude, stopped],
);

// Held to the limit, + greys out and stops there. Waits for it: frames are slow without a GPU.
await page.mouse.down();
await page.waitForFunction(
  () => document.querySelector('[aria-label^="Zoom i"]')?.getAttribute("aria-disabled") === "true",
  null,
  { timeout: 30000 },
);
await page.waitForTimeout(300);
await page.mouse.up();
checkThat("hold + to the limit", await state(), { altitude: 0.3 });
checkThat("held to the limit: + greyed out", await disabled(), {
  in: "true",
  out: "false",
  reset: "false",
});

// The reset button glides back to the default zoom, and greys out there.
await zoomReset.tap();
await page.waitForTimeout(100);
const gliding = (await state()).altitude;
check("reset: gliding, between the limit and 2", gliding > 0.3 && gliding < 2, gliding);
await reach(2);
await landed();
checkThat("reset: back at the default", await state(), { altitude: 2 });
checkThat("reset: greyed out at the default", await disabled(), { ...NONE, reset: "true" });

// On the flat map, with its own limits.
await switchToggle(viewToggle(page), { touch: true });
await waitForSwitch(page);
const flatStart = (await state()).altitude;
check(
  "flat: starts further out than the globe's closest",
  flatStart > 1 && flatStart < 2,
  flatStart,
);
checkThat("flat: nothing greyed out", await disabled(), { ...NONE, reset: "false" });
await zoomIn.tap();
await landed();
const flatIn = (await state()).altitude;
check("flat: tap + halves the altitude", near(flatIn, flatStart / 2), [flatStart, flatIn]);
await page.screenshot({ path: `${OUT}/z5-flat-in.png` });

// From the keyboard.
await zoomOut.focus();
await page.keyboard.press("Enter");
await landed();
const flatOut = (await state()).altitude;
check("flat: Enter on − doubles it back", near(flatOut, flatStart), flatOut);
await page.screenshot({ path: `${OUT}/z6-focus.png` });
await zoomReset.tap();
await landed();
checkThat("flat: reset", await state(), { altitude: 2 });
checkThat("flat: reset greyed out", await disabled(), { ...NONE, reset: "true" });

// With reduced motion a tap jumps a step at once, and a hold zooms on after a moment.
/** Waits until the camera rig has had a frame. */
const nextFrame = () =>
  page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", true));
const reducedStart = (await state()).altitude;
await zoomIn.tap();
// The jump comes on the next frame, from the camera rig.
await nextFrame();
checkThat("reduced: tap + jumps at once", [reducedStart, (await state()).altitude], [2, 1]);
await landed();
checkThat("reduced: tap + settled (no drift)", await state(), { altitude: 1 });
// − this time: the tap left it at the closest zoom.
const held = await zoomOut.boundingBox();
if (!held) throw new Error("no − button");
await page.mouse.move(held.x + held.width / 2, held.y + held.height / 2);
await page.mouse.down();
await nextFrame();
const jumped = await state();
await page.waitForTimeout(1500);
const zooming = await state();
await page.mouse.up();
const releasedAt = await state();
await landed();
const stoppedDead = (await state()).altitude;
check(
  "reduced: hold − jumps, zooms on, and stops dead when let go",
  jumped.altitude === 2 && zooming.altitude > 2 && near(stoppedDead, releasedAt.altitude, 1e-3),
  [jumped.altitude, zooming.altitude, releasedAt.altitude, stoppedDead],
);
const beforeReset = await state();
await zoomReset.tap();
// The jump comes on the next frame, from the camera rig.
await page.waitForTimeout(300);
checkThat(
  "reduced: reset jumps back",
  [beforeReset.altitude > 2, (await state()).altitude],
  [true, 2],
);

// A press while a 2D/3D cut fades out waits for the cut, then jumps a step from where
// the cut lands. Followed in the page, frame by frame, from the switch on. The press is
// Enter on +, sent in the page at once: a tap from here would come after the cut.
const cutting = page.evaluate(
  () =>
    new Promise<{ start: number; fading: number[]; landing: number; waiting: boolean }>((done) => {
      const store = window.__store;
      const start = store.getState();
      const arrivedAt = start.view === "globe" ? 1 : 0;
      const fading: number[] = [];
      const stop = store.subscribe((s) => {
        if (s.morphProgress !== arrivedAt) return void fading.push(s.altitude);
        stop();
        // The press still waiting when the cut lands shows it came during the fade-out.
        done({
          start: start.altitude,
          fading,
          landing: s.altitude,
          waiting: s.zoomMotion !== null,
        });
      });
      start.toggleView();
      const plus = document.querySelector<HTMLElement>(
        'button[aria-label="Zoom ind"], button[aria-label="Zoom in"]',
      );
      if (!plus) throw new Error("No + button");
      plus.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    }),
);
const cut = await cutting;
await waitForSwitch(page);
await landed();
const afterCut = (await state()).altitude;
check(
  "reduced: a press during the cut waits it out",
  cut.waiting && cut.fading.every((altitude) => altitude === cut.start),
  cut,
);
check(
  "reduced: … then jumps a step from where the cut lands",
  near(afterCut, cut.landing / 2, 1e-3),
  { landing: cut.landing, after: afterCut },
);
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", false));

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
