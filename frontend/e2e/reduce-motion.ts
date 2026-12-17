// The "Reduce motion" setting: nothing on the screen moves unless a finger moves it. Each
// check runs with the setting off first, so a check that can't see motion shows up, and
// then on: how many different camera positions a flick, a flight and the 2D/3D switch go
// through, the idle spin and its button, the dock's magnifying and its switches, and a
// pressed button.
// Then its own button and panel, and where the setting starts: at the system's own, until
// it's switched.
import type { Locator, Page } from "playwright-core";

import type { MapState } from "../src/hooks/store/mapStore.ts";
import type { KeyOfKind } from "../src/lib/overlay/settings.ts";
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
const browser = await launch();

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

/** The dock's switches, in order. The spin is a button by the zoom pill, not in a dock. */
const DOCK_SWITCHES = [
  "pins",
  "labels",
  "borders",
  "coastlines",
  "graticule",
  "scaleBar",
  "clouds",
  "sun",
  "moon",
  "stars",
  "heatmap",
  "sunTime",
];
/** How many frames the camera may move with reduced motion: a jump is one. */
const AT_ONCE = 1;
/** Fewer frames than this with it off is no animation. */
const ANIMATED = 10;

for (const on of [false, true]) {
  await set("idleSpin", false);
  await set("reduceMotion", on);
  const name = (what: string) => `${on ? "ON " : "off"} ${what}`;

  // What letting go of a moving map leaves behind (releaseVelocity): the simulated mouse
  // lets go too slowly for a flick.
  const flick = () =>
    page.evaluate(() => window.__store.getState().setCamera({ flickVelocity: { x: 1500, y: 0 } }));
  const flickMoves = await moves(page, flick, 1500);
  check(
    name(on ? "no drift after a flick" : "drifts after a flick"),
    on ? flickMoves === 0 : flickMoves > ANIMATED,
    flickMoves,
  );

  const flight = () =>
    page.evaluate(() => {
      const s = window.__store.getState();
      s.flyTo({ center: { lat: 40, lng: -3 }, altitude: s.altitude * 0.6 });
    });
  const flightMoves = await moves(page, flight, 1500);
  check(
    name(on ? "a flight jumps" : "a flight glides"),
    on ? flightMoves <= AT_ONCE : flightMoves > 5,
    flightMoves,
  );
  // The idle reset no longer moves the camera; from the flat map it's the view switch below.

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
    const switchMoves = await moves(page, () => switchToggle(viewToggle(page)), 3500);
    check(
      name(on ? `jumps to ${to}` : `morphs to ${to}`),
      on ? switchMoves <= AT_ONCE : switchMoves > ANIMATED,
      switchMoves,
    );
    const seen = await opacities;
    check(
      name(on ? `cross-fades to ${to}` : `the map stays opaque switching to ${to}`),
      on ? seen.includes("0.0") && seen.length > 3 : seen.join() === "1.0",
      seen,
    );
  }
  await page.screenshot({ path: `${OUT}/back-on-the-globe-${on ? "on" : "off"}.png` });

  // Switched on, which starts the spin at once.
  const spinMoves = await moves(page, () => set("idleSpin", true), 2500);
  check(
    name(on ? "the spin holds still" : "the spin turns the globe"),
    on ? spinMoves === 0 : spinMoves > ANIMATED,
    spinMoves,
  );
  await set("idleSpin", false);

  await page.evaluate(() => {
    // The news panel covers the left dock.
    window.__store.getState().setPanelOpen("news", false);
    window.__store.getState().setDockOpen("left", true);
    window.__store.getState().setDockOpen("right", true);
  });
  await page.waitForTimeout(600);
  const switches = page.getByRole("toolbar").getByRole("switch");
  checkThat(
    name("dock switches"),
    await switches.evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
    DOCK_SWITCHES,
  );
  const spin = page.locator("[data-spin]");
  const spinBefore = await page.evaluate(() => window.__settings.getState().idleSpin);
  await spin.hover();
  await page.waitForTimeout(400);
  const spinButton = {
    disabled: await spin.getAttribute("aria-disabled"),
    checked: await spin.getAttribute("aria-checked"),
    colour: await spin.evaluate((e) => getComputedStyle(e).color),
    label: await page.locator("[data-spin-name]").textContent(),
    described: await spin.evaluate(
      (e) => document.getElementById(e.getAttribute("aria-describedby") ?? "")?.textContent ?? null,
    ),
  };
  check(
    name(on ? "spin button disabled, explained" : "spin button usable"),
    on
      ? spinButton.disabled === "true" &&
          !!spinButton.label &&
          spinButton.described === spinButton.label
      : spinButton.disabled === "false" && spinButton.described === null,
    spinButton,
  );
  await page.screenshot({ path: `${OUT}/spin-switch-${on ? "on" : "off"}.png` });
  // The raw mouse: Playwright's click waits for a disabled button to be enabled.
  await page.mouse.down();
  await page.mouse.up();
  const switched =
    (await page.evaluate(() => window.__settings.getState().idleSpin)) !== spinBefore;
  check(name(on ? "a click on it does nothing" : "a click on it switches it"), switched !== on);
  await set("idleSpin", false);
  // The click was outside the docks, so it closed them.
  await page.evaluate(() => {
    window.__store.getState().setDockOpen("left", true);
    window.__store.getState().setDockOpen("right", true);
  });
  await page.waitForTimeout(600);
  const pins = page.locator('[data-dock-key="pins"]');
  await pins.hover();
  await page.waitForTimeout(600);
  const widths = await switches.evaluateAll((all) =>
    all.map((s) => Math.round(s.getBoundingClientRect().width)),
  );
  const magnified = Math.max(...widths) > Math.min(...widths);
  check(
    name(on ? "the dock doesn't magnify" : "the dock magnifies under the pointer"),
    magnified !== on,
    widths,
  );
  await pins.click();
  await page.waitForTimeout(400);
  check(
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
  const [transform] = await gear.evaluate((e) => [
    getComputedStyle(e).transform,
    getComputedStyle(e).opacity,
  ]);
  check(
    name(on ? "gear pressed: no shrink" : "gear pressed: shrinks"),
    (transform === "none") === on,
    transform,
  );
  await page.mouse.move(960, 500);
  await page.mouse.up();
}
// A finger on the disabled spin button: its explanation stays up for a moment.
const touch = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true });
const finger = await touch.newPage();
await load(finger);
await finger.evaluate(() => window.__settings.getState().setSetting("reduceMotion", true));
await finger.waitForTimeout(600);
const spinTile = finger.locator("[data-spin]");
const spinBeforeTap = await finger.evaluate(() => window.__settings.getState().idleSpin);
const tile = await boxOf(spinTile);
await finger.touchscreen.tap(tile.x + tile.width / 2, tile.y + tile.height / 2);
const shown = () =>
  finger.locator("[data-spin-name]").evaluate((e) => Number(getComputedStyle(e).opacity));
await finger.waitForTimeout(1500);
checkThat("touch: explained 1.5 s later", await shown(), 1);
await finger.screenshot({ path: `${OUT}/explained-720p.png` });
await finger.waitForTimeout(3500);
check("touch: gone 5 s later", (await shown()) === 0);
checkThat(
  "touch: left alone",
  await finger.evaluate(() => window.__settings.getState().idleSpin),
  spinBeforeTap,
);
await touch.close();

// Its own button, between the bug and the gear, and its panel.
await set("reduceMotion", false);
const button = (name: RegExp) => page.getByRole("button", { name });
const a11y = button(/^(tilgængelighed|accessibility)$/i);
const left = async (locator: Locator) => (await boxOf(locator)).x;
const order = [
  await left(button(/^(debugtilstand|debug mode)$/i)),
  await left(a11y),
  await left(button(/^(indstillinger|settings)$/i)),
];
check(
  "bug, accessibility, gear from the left",
  order[0]! < order[1]! && order[1]! < order[2]!,
  order,
);
const panel = page.locator("#accessibility-panel");
check("panel closed at start", !(await panel.isVisible()));
await a11y.click();
const icons = await page
  .locator("#accessibility-panel h2 svg, [aria-controls='accessibility-panel'] svg")
  .evaluateAll((all) => all.map((svg) => svg.getAttribute("class")));
checkThat("panel heading", await panel.getByRole("heading").textContent(), "Tilgængelighed");
check(
  "the same icon on the button and the panel",
  icons.length === 2 && icons[0] === icons[1],
  icons,
);
checkThat("panel switches", await panel.getByRole("switch").allTextContents(), [
  "Reducer bevægelse",
]);
const reduce = panel.getByRole("switch", { name: /^(reducer bevægelse|reduce motion)$/i });
const isOn = async () => ({
  switch: await reduce.getAttribute("aria-checked"),
  marked: await page.evaluate(() => document.documentElement.hasAttribute("data-reduce-motion")),
});
checkThat("off at first", await isOn(), { switch: "false", marked: false });
await reduce.click();
checkThat("on", await isOn(), { switch: "true", marked: true });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/panel.png` });
await button(/^(indstillinger|settings)$/i).click();
check("the settings close it", !(await panel.isVisible()));
check(
  "not in the settings",
  (await page
    .locator("#settings-panel")
    .getByRole("switch", { name: /bevægelse|motion/i })
    .count()) === 0,
);
await a11y.click();
check("and it closes the settings", !(await page.locator("#settings-panel").isVisible()));
await button(/english/i).click();
checkThat("in English", await panel.getByRole("heading").textContent(), "Accessibility");
await page.evaluate(() => window.__store.getState().resetView());
checkThat(
  "closed by the idle reset, still on",
  {
    closed: !(await panel.isVisible()),
    on: await page.evaluate(() => window.__settings.getState().reduceMotion),
  },
  { closed: true, on: true },
);
checkNoErrors(errors);

// Where it starts. The system's is read on every load.
const asked = await open("reduce");
const state = (p: Page) =>
  p.evaluate(() => ({
    on: window.__settings.getState().reduceMotion,
    marked: document.documentElement.hasAttribute("data-reduce-motion"),
  }));
checkThat("system asks: starts on", await state(asked.page), { on: true, marked: true });
await asked.page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", false));
await load(asked.page);
checkThat("switched off: stays off after a reload", await state(asked.page), {
  on: false,
  marked: false,
});
await asked.page.evaluate(() => window.__settings.getState().resetSettings());
checkThat("reset: back to the system's", await state(asked.page), { on: true, marked: true });
checkNoErrors(asked.errors);
await finish(browser);
