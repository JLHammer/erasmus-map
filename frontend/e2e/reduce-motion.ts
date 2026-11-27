// The "Reduce motion" setting: nothing on the screen moves unless a finger moves it. Each
// check runs with the setting off first, so a check that can't see motion shows up, and
// then on: how many different camera positions a flick, a flight, the idle reset and the
// 2D/3D switch go through, the idle spin, the dock's magnifying and its switches, and a pressed button.
// Then its own button and panel, and where the setting starts: at the system's own, until
// it's switched.
import type { Locator, Page } from "playwright-core";

import type { MapState } from "../src/hooks/store/mapStore.ts";
import type { KeyOfKind } from "../src/lib/settings.ts";
import {
  boxOf,
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchSlider,
  viewToggle,
} from "./common.ts";

declare global {
  interface Window {
    /** Starts collecting the different values of `read` seen as the map store changes. */
    __watch: (read: (s: MapState) => unknown) => void;
    /** Stops the watch, and returns how many times the value changed. */
    __stop: () => number;
    /** Watches the camera: where it is, how high, the morph and the flat map's origin. */
    __watchCamera: () => void;
  }
}

const OUT = outDir("reduce-motion");
// The real GPU: under software GL the map draws about one frame a second.
const browser = await launch({ gpu: true });

async function open(reducedMotion: "reduce" | "no-preference") {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    reducedMotion,
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await load(page);
  return { page, errors };
}

async function load(page: Page) {
  await openMap(page, 4000, { spin: true });
  await page.evaluate(() => {
    /** Starts collecting the different values of `read` seen, one look per change of the store. */
    window.__watch = (read) => {
      const seen = [JSON.stringify(read(window.__store.getState()))];
      const stop = window.__store.subscribe((s) => {
        const value = JSON.stringify(read(s));
        if (value !== seen.at(-1)) seen.push(value);
      });
      window.__stop = () => (stop(), seen.length - 1);
    };
    window.__watchCamera = () =>
      window.__watch((s) => [s.center, s.altitude, s.morphProgress, s.originLat]);
  });
}

/** Camera positions gone through while `action` runs and for `ms` after. */
async function moves(page: Page, action: () => Promise<unknown>, ms: number) {
  await page.evaluate(() => window.__watchCamera());
  await action();
  await page.waitForTimeout(ms);
  return page.evaluate(() => window.__stop());
}

const { page, errors } = await open("no-preference");
const set = (key: KeyOfKind<"switch">, value: boolean) =>
  page.evaluate(([key, value]) => window.__settings.getState().setSetting(key, value), [
    key,
    value,
  ] as const);

for (const on of [false, true]) {
  await set("idleSpin", false);
  await set("reduceMotion", on);
  const name = (what: string) => `${on ? "ON " : "off"} ${what}`;

  // What letting go of a moving map leaves behind (releaseVelocity): the simulated mouse
  // lets go too slowly for a flick.
  const flick = () =>
    page.evaluate(() => window.__store.getState().setCamera({ flickVelocity: { x: 1500, y: 0 } }));
  log(name("moves after a flick"), await moves(page, flick, 1500));

  const flight = () =>
    page.evaluate(() => {
      const s = window.__store.getState();
      s.flyTo({ center: { lat: 40, lng: -3 }, altitude: s.altitude * 0.6 });
    });
  log(name("moves in a flight"), await moves(page, flight, 1500));
  // The real idle reset, a minute after the last touch, from where the flight went.
  const idleReset = () =>
    page.evaluate(() => {
      window.__pauseIdleReset = false;
      window.__store.setState({ lastTouchAt: performance.now() - 61_000 });
    });
  log(name("moves in the idle reset"), await moves(page, idleReset, 3000));
  await page.evaluate(() => {
    window.__pauseIdleReset = true;
    window.__store.setState({ lastTouchAt: performance.now() });
  });

  for (const to of ["2D", "3D"]) {
    const opacities = page.evaluate(async () => {
      const map = document.querySelector("canvas")?.parentElement;
      if (!map) throw new Error("No map canvas");
      const seen = new Set<string>();
      const end = performance.now() + 1200;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        seen.add(Number(map.style.opacity || 1).toFixed(1));
      }
      return [...seen];
    });
    log(
      name(`moves switching to ${to}`),
      await moves(page, () => switchSlider(viewToggle(page)), 3500),
    );
    log(name(`the map's opacity meanwhile`), await opacities);
  }
  await page.screenshot({ path: `${OUT}/back-on-the-globe-${on ? "on" : "off"}.png` });

  // Switched on, which starts the spin at once.
  log(name("moves with the spin on"), await moves(page, () => set("idleSpin", true), 2500));
  await set("idleSpin", false);

  await page.evaluate(() => {
    // The news panel covers the left dock.
    window.__store.getState().setNewsOpen(false);
    window.__store.getState().setDockOpen("left", true);
    window.__store.getState().setDockOpen("right", true);
  });
  await page.waitForTimeout(600);
  const switches = page.getByRole("toolbar").getByRole("switch");
  log(
    name("dock switches"),
    await switches.evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
  );
  const spin = page.locator('[data-dock-key="idleSpin"]');
  const spinBefore = await page.evaluate(() => window.__settings.getState().idleSpin);
  await spin.hover();
  await page.waitForTimeout(400);
  log(name("spin switch"), {
    disabled: await spin.getAttribute("aria-disabled"),
    checked: await spin.getAttribute("aria-checked"),
    colour: await spin.evaluate((e) => getComputedStyle(e).color),
    label: await spin.evaluate((e) => {
      if (!e.previousElementSibling) throw new Error("No name beside the spin switch");
      return e.previousElementSibling.textContent;
    }),
    described: await spin.evaluate(
      (e) => document.getElementById(e.getAttribute("aria-describedby") ?? "")?.textContent ?? null,
    ),
  });
  await page.screenshot({ path: `${OUT}/spin-switch-${on ? "on" : "off"}.png` });
  // The raw mouse: Playwright's click waits for a disabled button to be enabled.
  await page.mouse.down();
  await page.mouse.up();
  log(
    name("a click on it switches it"),
    (await page.evaluate(() => window.__settings.getState().idleSpin)) !== spinBefore,
  );
  await set("idleSpin", false);
  const pins = page.locator('[data-dock-key="pins"]');
  await pins.hover();
  await page.waitForTimeout(600);
  log(
    name("dock widths over pins"),
    await switches.evaluateAll((all) =>
      all.map((s) => Math.round(s.getBoundingClientRect().width)),
    ),
  );
  await pins.click();
  await page.waitForTimeout(400);
  log(
    name("a dock click still switches"),
    !(await page.evaluate(() => window.__settings.getState().pins)),
  );
  await set("pins", true);
  await page.evaluate(() => window.__store.getState().closeDocks());
  await page.mouse.move(960, 500);

  const gear = page.getByRole("button", { name: /^(indstillinger|settings)$/i });
  await gear.hover();
  await page.mouse.down();
  await page.waitForTimeout(400);
  log(
    name("gear pressed"),
    await gear.evaluate((e) => [getComputedStyle(e).transform, getComputedStyle(e).opacity]),
  );
  await page.mouse.move(960, 500);
  await page.mouse.up();
}
// A finger on the disabled spin switch: its explanation stays up for a moment.
const touch = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true });
const finger = await touch.newPage();
await load(finger);
await finger.evaluate(() => window.__settings.getState().setSetting("reduceMotion", true));
await finger.evaluate(() => {
  window.__store.getState().setNewsOpen(false);
  window.__store.getState().setDockOpen("left", true);
});
await finger.waitForTimeout(600);
const spinTile = finger.locator('[data-dock-key="idleSpin"]');
const tile = await boxOf(spinTile);
await finger.touchscreen.tap(tile.x + tile.width / 2, tile.y + tile.height / 2);
const shown = () =>
  spinTile.evaluate((e) => {
    if (!e.previousElementSibling) throw new Error("No name beside the spin switch");
    return Number(getComputedStyle(e.previousElementSibling).opacity);
  });
await finger.waitForTimeout(1500);
log("touch: explained 1.5 s later", await shown());
await finger.screenshot({ path: `${OUT}/explained-720p.png` });
await finger.waitForTimeout(3500);
log("touch: gone 5 s later", (await shown()) === 0);
log("touch: left alone", await finger.evaluate(() => window.__settings.getState().idleSpin));
await touch.close();

// Its own button, between the bug and the gear, and its panel.
await set("reduceMotion", false);
const button = (name: RegExp) => page.getByRole("button", { name });
const a11y = button(/^(tilgængelighed|accessibility)$/i);
const left = async (locator: Locator) => (await boxOf(locator)).x;
log("bug, accessibility, gear from the left", [
  await left(button(/^(debugtilstand|debug mode)$/i)),
  await left(a11y),
  await left(button(/^(indstillinger|settings)$/i)),
]);
const panel = page.locator("#accessibility-panel");
log("panel closed at start", !(await panel.isVisible()));
await a11y.click();
log("panel", {
  heading: await panel.getByRole("heading").textContent(),
  icons: await page
    .locator("#accessibility-panel h2 svg, [aria-controls='accessibility-panel'] svg")
    .evaluateAll((all) => all.map((svg) => svg.getAttribute("class"))),
  switches: await panel.getByRole("switch").allTextContents(),
});
const reduce = panel.getByRole("switch", { name: /^(reducer bevægelse|reduce motion)$/i });
const isOn = async () => ({
  switch: await reduce.getAttribute("aria-checked"),
  marked: await page.evaluate(() => document.documentElement.hasAttribute("data-reduce-motion")),
});
log("off at first", await isOn());
await reduce.click();
log("on", await isOn());
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/panel.png` });
await button(/^(indstillinger|settings)$/i).click();
log("the settings close it", !(await panel.isVisible()));
log(
  "not in the settings",
  (await page
    .locator("#settings-panel")
    .getByRole("switch", { name: /bevægelse|motion/i })
    .count()) === 0,
);
await a11y.click();
log("and it closes the settings", !(await page.locator("#settings-panel").isVisible()));
await button(/english/i).click();
log("in English", await panel.getByRole("heading").textContent());
await page.evaluate(() => window.__store.getState().resetView());
log("closed by the idle reset, still on", {
  closed: !(await panel.isVisible()),
  on: await page.evaluate(() => window.__settings.getState().reduceMotion),
});
log("errors", errors);

// Where it starts. The system's is read on every load.
const asked = await open("reduce");
const state = (p: Page) =>
  p.evaluate(() => ({
    on: window.__settings.getState().reduceMotion,
    marked: document.documentElement.hasAttribute("data-reduce-motion"),
  }));
log("system asks: starts", await state(asked.page));
await asked.page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", false));
await load(asked.page);
log("switched off, after a reload", await state(asked.page));
await asked.page.evaluate(() => window.__settings.getState().resetSettings());
log("reset", await state(asked.page));
log("errors", asked.errors);
await browser.close();
