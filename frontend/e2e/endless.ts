// The endless flat map (lib/map/endlessMap.ts, the setting on the Advanced page): with edges
// while it's off, dragged all the way round while it's on (zoomed in and all the way
// out), a picture that doesn't change when it's switched on or off, a flight over the
// edge to a location, and the 2D/3D switch from where the map was dragged to, in both
// directions. Saves screenshots, and logs the frame times of a drag with it on and off.
import {
  check,
  checkNoErrors,
  collectErrors,
  finish,
  launch,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
  waitForSwitch,
} from "./common.ts";

declare global {
  interface Window {
    /** The drag being measured by dragEast: degrees gone east, and each frame's time in ms. */
    __trip: { degrees: number; frames: number[]; lng: number; on: boolean };
  }
}

const OUT = outDir("endless");
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = collectErrors(page);
await openMap(page, 5000);
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));

const shot = (name: string) => page.screenshot({ path: `${OUT}/${name}.png` });
const state = () =>
  page.evaluate(() => {
    const { center, altitude, centralMeridian, view } = window.__store.getState();
    return { lng: center.lng, lat: center.lat, altitude, centralMeridian, view };
  });
const gear = page.getByRole("button", { name: /^(indstillinger|settings)$/i });
const panel = page.locator("#settings-panel");
const endlessSwitch = panel.getByRole("switch", { name: /^(uendeligt 2d-kort|endless 2d map)$/i });

async function openAdvanced() {
  await gear.click();
  await panel
    .getByRole("button", { name: /^(avancerede indstillinger|advanced settings)$/i })
    .click();
}

/**
 * Drags the map to the left `times` times, and returns how many degrees east it went, and
 * the frame times.
 */
async function dragEast(times: number) {
  await page.evaluate(() => {
    const trip: Window["__trip"] = {
      degrees: 0,
      frames: [],
      lng: window.__store.getState().center.lng,
      on: true,
    };
    window.__trip = trip;
    let last = performance.now();
    const step = (now: number) => {
      if (!trip.on) return;
      const { lng } = window.__store.getState().center;
      trip.degrees += ((((lng - trip.lng + 180) % 360) + 360) % 360) - 180;
      trip.lng = lng;
      trip.frames.push(now - last);
      last = now;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  for (let i = 0; i < times; i++) {
    await page.mouse.move(1300, 620);
    await page.mouse.down();
    for (let x = 1300; x >= 500; x -= 40) await page.mouse.move(x, 620);
    // A pause before the release, so it doesn't flick.
    await page.waitForTimeout(150);
    await page.mouse.up();
  }
  await page.waitForTimeout(300);
  return page.evaluate(() => {
    const { degrees, frames } = window.__trip;
    window.__trip.on = false;
    const sorted = frames.slice(2).sort((a, b) => a - b);
    const at = (share: number) => Math.round(sorted[Math.floor(sorted.length * share)]! * 10) / 10;
    return { degrees: Math.round(degrees), medianMs: at(0.5), p95Ms: at(0.95) };
  });
}

/** The share of the map's pixels (left of the panel) that differ between two screenshots. */
async function difference(a: Buffer, b: Buffer) {
  return page.evaluate(
    async (images) => {
      const pixels = await Promise.all(
        images.map(async (base64) => {
          const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
          const bitmap = await createImageBitmap(blob);
          const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          if (!ctx) throw new Error("No 2D canvas to compare the screenshots on");
          ctx.drawImage(bitmap, 0, 0);
          return ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
        }),
      );
      const [a, b] = pixels;
      if (!a || !b) throw new Error("Two screenshots to compare");
      let different = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = [0, 1, 2].map((c) => Math.abs(a[i + c]! - b[i + c]!)); // same size
        if (Math.max(...d) > 8) different++;
      }
      return different / (a.length / 4);
    },
    [a, b].map((buffer) => buffer.toString("base64")),
  );
}
const mapClip = () => page.screenshot({ clip: { x: 0, y: 90, width: 1480, height: 900 } });

/** Further than this in one go means the map went round: with edges it stops at one. */
const HALF_ROUND_DEG = 180;
/** The share of the map's pixels a switch may change: none, but for a stray pixel. */
const SAME_PICTURE = 0.001;
/** Whether two longitudes are the same place. */
const sameLng = (a: number, b: number) => Math.abs(a - b) < 0.5;

await switchToggle(viewToggle(page));
await waitForSwitch(page);
const offTrip = await dragEast(12);
check("off: stops at the edge", offTrip.degrees < HALF_ROUND_DEG, offTrip);
await shot("1-off-at-the-edge");

await openAdvanced();
check("off at start", (await endlessSwitch.getAttribute("aria-checked")) === "false");
await page.waitForTimeout(800);
const beforeOn = await mapClip();
await endlessSwitch.click();
await page.waitForTimeout(800);
const changedOn = await difference(beforeOn, await mapClip());
check("switching it on keeps the picture", changedOn < SAME_PICTURE, changedOn);
await shot("2-switched-on");
await gear.click();

const onTrip = await dragEast(12);
check("on: drags on round the world", onTrip.degrees > 2 * HALF_ROUND_DEG, onTrip);
const dragged = await state();
check("on: centred on the camera", dragged.lng === dragged.centralMeridian);
await shot("3-dragged-round");

// All the way out: every pixel of the map is on screen, and its edges are the screen's.
await page.mouse.move(960, 540);
for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
await page.waitForTimeout(800);
const outTrip = await dragEast(8);
check("zoomed out: drags on round the world", outTrip.degrees > 2 * HALF_ROUND_DEG, outTrip);
// Europe across the edge.
await page.evaluate(() =>
  window.__store.setState((s) => ({ center: { lat: s.center.lat, lng: -170 } })),
);
await page.waitForTimeout(1200);
await shot("4-europe-at-the-edge");

// A flight to a location from the other side of the world.
const id = await page.evaluate(() => {
  window.__store.setState((s) => ({ center: { lat: 30, lng: 170 }, altitude: s.altitude / 3 }));
  const location = window.__locations.find((l) => l.position.lng > -30 && l.position.lng < 0);
  if (!location) throw new Error("No location between 30° W and 0°");
  window.__store.getState().expandLocation(location.id, { flyTo: { ...location.position } });
  return location.position;
});
await page.waitForTimeout(2500);
const landed = await state();
check(
  "flew over the edge to it",
  sameLng(landed.lng, id.lng) && Math.abs(landed.lat - id.lat) < 0.5,
  { goal: id, at: landed },
);
await shot("5-flight");
await page.evaluate(() => window.__store.getState().expandLocation(null));

// Back to 3D and 2D again, from the Pacific.
await page.evaluate(() =>
  window.__store.setState((s) => ({ center: { lat: 20, lng: 170 }, altitude: s.altitude })),
);
await page.waitForTimeout(600);
const beforeSwitch = await state();
await switchToggle(viewToggle(page));
for (let i = 0; i < 4; i++) await shot(`6-to-3d-${i}`);
await waitForSwitch(page);
await page.waitForTimeout(500);
const onGlobe = await state();
check("3D: same place", sameLng(onGlobe.lng, beforeSwitch.lng), {
  before: beforeSwitch.lng,
  after: onGlobe.lng,
});
await switchToggle(viewToggle(page));
await waitForSwitch(page);
await page.waitForTimeout(500);
const backFlat = (await state()).lng;
check("2D: same place", sameLng(backFlat, beforeSwitch.lng), backFlat);
const onwards = await dragEast(4);
check("2D: drags on from there", onwards.degrees > 100, onwards);

// Off again: the picture stays, and the map has edges 180° from where it was.
await openAdvanced();
await page.waitForTimeout(800);
const beforeOff = await mapClip();
await endlessSwitch.click();
await page.waitForTimeout(800);
const changedOff = await difference(beforeOff, await mapClip());
check("switching it off keeps the picture", changedOff < SAME_PICTURE, changedOff);
await gear.click();
const off = await state();
const offAgain = await dragEast(12);
check("off again: stops at an edge", offAgain.degrees < HALF_ROUND_DEG, offAgain);
const edge = await state();
check("off: kept its centre", off.centralMeridian === edge.centralMeridian);

// Switched on, zoomed out and dragged, then the idle reset: back on the globe, over the same spot.
await page.evaluate(() => window.__store.getState().resetView());
await waitForSwitch(page);
await page.waitForTimeout(1500);
const afterReset = await state();
check(
  "idle reset: the globe at the default zoom",
  afterReset.view === "globe" && afterReset.altitude === 2,
  afterReset,
);

// With reduced motion the switch is a cut. And the choice is kept over a reload.
await openAdvanced();
await endlessSwitch.click();
await openMap(page, 4000);
await openAdvanced();
check("on after a reload", (await endlessSwitch.getAttribute("aria-checked")) === "true");
await panel.getByRole("button", { name: /^(tilbage|back)$/i }).click();
await panel.getByRole("button", { name: /^(nulstil til standard|reset to defaults)$/i }).click();
await panel
  .getByRole("button", { name: /^(avancerede indstillinger|advanced settings)$/i })
  .click();
check("off after the reset", (await endlessSwitch.getAttribute("aria-checked")) === "false");
await endlessSwitch.click();
await gear.click();
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", true));
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
await switchToggle(viewToggle(page));
await waitForSwitch(page);
const reducedTrip = await dragEast(12);
check(
  "reduced motion: drags on round the world",
  reducedTrip.degrees > 2 * HALF_ROUND_DEG,
  reducedTrip,
);
const cutFrom = await state();
await switchToggle(viewToggle(page));
await waitForSwitch(page);
await page.waitForTimeout(800);
const cutTo = (await state()).lng;
check("reduced motion, 3D: same place", sameLng(cutTo, cutFrom.lng), {
  before: cutFrom.lng,
  after: cutTo,
});

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
