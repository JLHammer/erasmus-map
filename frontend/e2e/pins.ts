// Pin taps on the globe and the flat map: tap a pin, tap empty space, a drag that
// ends on a pin, a pin on the back of the globe, and pin size zoomed out on the flat map.
// Checks the store's state after each step and saves screenshots.
import type { MapState } from "../src/hooks/store/mapStore.ts";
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
  waitForSwitch,
} from "./common.ts";

/** An RGB colour, 0 to 255 each. */
type Rgb = readonly [number, number, number];

const OUT = outDir("pins");
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

const state = () =>
  page.evaluate(() => {
    const s = window.__store.getState();
    return {
      expanded: s.expandedLocationIds,
      view: s.view,
      morph: +s.morphProgress.toFixed(2),
      center: s.center,
      altitude: +s.altitude.toFixed(2),
    };
  });
/** Moves the camera straight to a spot, stopping any flick or flight. */
const moveCamera = (camera: Partial<Pick<MapState, "center" | "altitude">>) =>
  page.evaluate(
    (camera) =>
      window.__store.setState({ ...camera, flickVelocity: { x: 0, y: 0 }, returnTo: null }),
    camera,
  );

// Finds pin dots by colour in a screenshot. Returns cluster centres.
async function findPins(color: Rgb) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(
    async ({ png, color }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + png;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("No 2D canvas to read the screenshot on");
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const clusters: { x: number; y: number; n: number }[] = [];
      for (let y = 0; y < c.height; y += 2)
        for (let x = 0; x < c.width; x += 2) {
          const i = (y * c.width + x) * 4;
          if (
            // i is a pixel's first byte, so its colour's three are in range.
            Math.abs(d[i]! - color[0]) < 12 &&
            Math.abs(d[i + 1]! - color[1]) < 12 &&
            Math.abs(d[i + 2]! - color[2]) < 12
          ) {
            const k = clusters.find((q) => Math.hypot(q.x / q.n - x, q.y / q.n - y) < 20);
            if (k) {
              k.x += x;
              k.y += y;
              k.n++;
            } else clusters.push({ x, y, n: 1 });
          }
        }
      return clusters
        .filter((q) => q.n > 3)
        .map((q) => ({ x: Math.round(q.x / q.n), y: Math.round(q.y / q.n), n: q.n }));
    },
    { png, color },
  );
}
// theme.colors.pin and theme.colors.pinExpanded in src/styles/theme.ts.
const PIN: Rgb = [0xf2, 0xa5, 0x41];
const EXPANDED: Rgb = [0xe4, 0x57, 0x2e];

await page.screenshot({ path: `${OUT}/1-globe.png` });
const globePins = await findPins(PIN);
log("globe: pins found", globePins);
check("globe: pins found", globePins.length >= 2, globePins.length);
const [p1, p2] = globePins;
if (!p1 || !p2) throw new Error("Fewer than two pins found on the globe");

await page.mouse.click(p1.x, p1.y);
await page.waitForTimeout(200);
const tapped = await state();
check("tap pin: expands it", tapped.expanded.length === 1, tapped.expanded);
// The pin's new texture can take a few frames to show: look again a few times.
let expandedPins = await findPins(EXPANDED);
for (let i = 0; i < 5 && expandedPins.length !== 1; i++) {
  await page.waitForTimeout(300);
  expandedPins = await findPins(EXPANDED);
}
checkThat("tap pin: one pin in the expanded colour", expandedPins.length, 1);
await page.screenshot({ path: `${OUT}/2-expanded.png` });

// Bottom left, clear of the dock's icon, the © and the pin's chips.
const EMPTY = { x: 200, y: 700 };
checkThat(
  "the empty spot is on the map",
  await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, EMPTY),
  "CANVAS",
);
await page.mouse.click(EMPTY.x, EMPTY.y);
await page.waitForTimeout(200);
checkThat("tap empty space: collapses", (await state()).expanded, []);

// A drag that starts and ends on a pin must not expand it.
await page.mouse.move(p2.x, p2.y);
await page.mouse.down();
await page.mouse.move(p2.x + 60, p2.y, { steps: 6 });
await page.mouse.move(p2.x, p2.y, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(1500);
checkThat("drag ending on a pin: doesn't expand it", (await state()).expanded, []);

// Pin on the back: put a location's antipode at the screen centre, so the location
// sits right behind the globe there, expand another location, and tap the centre.
// The back-side pin must not be hit.
const [behind, other] = await page.evaluate(() => window.__locations);
if (!behind || !other) throw new Error("Fewer than two locations to test with");
await page.evaluate((id) => window.__store.getState().expandLocation(id), other.id);
await moveCamera({
  center: {
    lat: -behind.position.lat,
    lng: behind.position.lng > 0 ? behind.position.lng - 180 : behind.position.lng + 180,
  },
});
await page.waitForTimeout(300);
await page.mouse.click(640, 400);
await page.waitForTimeout(200);
checkThat("tap over a pin on the back: not hit, collapses", (await state()).expanded, []);
await page.screenshot({ path: `${OUT}/3-back-side.png` });

// Switch to the flat map.
await page.evaluate(() => window.__store.getState().expandLocation(null));
await moveCamera({ center: { lat: 50, lng: 10 } });
await page.evaluate(() => window.__store.getState().toggleView());
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/4-mid-switch.png` });
check("mid-switch: pins shown", (await findPins(PIN)).length > 0);
await waitForSwitch(page);
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/5-flat.png` });
const flatPins = await findPins(PIN);
log("flat: state", await state());
check("flat: pins found", flatPins.length > 0, flatPins.length);
const [flatPin] = flatPins;
if (flatPin) {
  await page.mouse.click(flatPin.x, flatPin.y);
  await page.waitForTimeout(200);
  check("flat: tap pin expands it", (await state()).expanded.length === 1);
}

// Zoomed out on the flat map: pins should keep their on-screen size.
await page.evaluate(() => window.__store.getState().expandLocation(null));
await moveCamera({ altitude: 99 });
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/6-flat-zoomed-out.png` });
log("flat zoomed out: state", await state());
const outPins = await findPins(PIN);
// The same size on screen: about as many pixels in each as at the closer zoom.
const pixels = (pins: { n: number }[]) => Math.max(...pins.map((pin) => pin.n));
check(
  "flat zoomed out: pins keep their size",
  outPins.length > 0 && Math.abs(pixels(outPins) - pixels(flatPins)) <= pixels(flatPins) * 0.2,
  { out: outPins.map((pin) => pin.n), closer: flatPins.map((pin) => pin.n) },
);

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
