// Shared setup for the browser scripts in this folder. They need the dev server
// (npm run dev) on localhost:5173 and Google Chrome installed.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

export const APP_URL = "http://localhost:5173/";

/** The output folder: the first argument, or e2e/shots/<name>/ next to this file. */
export function outDir(name) {
  const dir = process.argv[2] ?? fileURLToPath(new URL(`./shots/${name}/`, import.meta.url));
  mkdirSync(dir, { recursive: true });
  return dir.replace(/[\\/]$/, "");
}

/**
 * Starts headless Chrome. Software GL (SwiftShader) by default, so it runs the same
 * on any machine; `gpu: true` uses the real GPU, for smooth burst screenshots.
 */
export function launch({ gpu = false } = {}) {
  return chromium.launch({
    channel: "chrome",
    headless: true,
    args: gpu
      ? ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11"]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
}

/** Collects console errors (and warnings, with `warnings`) and uncaught page errors. */
export function collectErrors(page, { warnings = false } = {}) {
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" || (warnings && m.type() === "warning")) {
      errors.push(`[${m.type()}] ${m.text()}`);
    }
  });
  page.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));
  return errors;
}

/**
 * Shifts the page's clock to `time` (an ISO string), still ticking. Call it before
 * openMap. (Playwright's page.clock freezes the animation timers too, so the view
 * switch would never finish.)
 */
export function shiftClock(page, time) {
  return page.addInitScript((start) => {
    const RealDate = Date;
    const offset = start - RealDate.now();
    window.Date = class extends RealDate {
      constructor(...args) {
        super(...(args.length ? args : [RealDate.now() + offset]));
      }
      static now() {
        return RealDate.now() + offset;
      }
    };
  }, Date.parse(time));
}

/**
 * Opens the map, waits for it to settle, and puts the app's own store and the
 * locations from Sanity on window.__store and window.__locations.
 *
 * The modules are imported by the exact URL the app loaded them from. After a file
 * changes, Vite serves it as e.g. mapStore.ts?t=123, and importing it without that
 * query would load a second copy with its own state.
 *
 * The idle spin is switched off, as it would turn the globe in the middle of a check;
 * `spin: true` leaves it as it is.
 */
export async function openMap(page, settleMs = 6000, { spin = false } = {}) {
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30000 });
  await page.waitForTimeout(settleMs);
  await page.evaluate(async (spin) => {
    const appUrl = (path) =>
      performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .find((name) => new URL(name).pathname === path) ?? path;
    window.__store = (await import(appUrl("/src/hooks/store/mapStore.ts"))).useMapStore;
    if (!spin) {
      const { useSettingsStore } = await import(appUrl("/src/hooks/store/settingsStore.ts"));
      useSettingsStore.getState().setSetting("idleSpin", false);
    }
    const { sanityClient } = await import(appUrl("/src/sanity/client.ts"));
    window.__locations = await sanityClient.fetch(
      `*[_type == "location" && defined(position)]{ _id, name, position }`,
    );
  }, spin);
}

/**
 * Waits until the view switch has finished: no switch path and the morph at its end.
 * Under software GL a switch can take several seconds, so fixed waits aren't enough.
 */
export const waitForSwitch = (page) =>
  page.waitForFunction(
    () => {
      const s = window.__store.getState();
      return s.switchPath === null && s.morphProgress === (s.view === "flat" ? 1 : 0);
    },
    null,
    { timeout: 30000 },
  );

/** The 2D/3D toggle, by its label in either language ("Skift til 2D-visning", "Switch to 3D view"). */
export const viewToggle = (page) =>
  page.getByRole("button", { name: /Skift til \dD|Switch to \dD/ });

/**
 * Switches a two-sided slider (the 2D/3D or DA/EN one) with a tap on its other side, the
 * one its label names. A tap on the side that's already on does nothing.
 */
export async function switchSlider(button, { touch = false } = {}) {
  const right = /3D|English/.test(await button.getAttribute("aria-label"));
  const { width, height } = await button.boundingBox();
  const position = { x: width * (right ? 0.75 : 0.25), y: height / 2 };
  await (touch ? button.tap({ position }) : button.click({ position }));
}

export const log = (label, value) => console.log(label.padEnd(34), JSON.stringify(value));
