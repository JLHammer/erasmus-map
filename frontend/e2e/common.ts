// Shared setup for the browser scripts in this folder. They need the dev server
// (npm run dev) on localhost:5173 and Google Chrome installed.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { chromium, type Browser, type Locator, type Page } from "playwright-core";
import type { StorageValue } from "zustand/middleware";

import type { LANGUAGE_STORAGE_KEY } from "../src/hooks/store/languageStore.ts";
import type { SETTINGS_STORAGE_KEY, SETTINGS_VERSION } from "../src/hooks/store/settingsStore.ts";
import type { IDLE_SPIN_DELAY_MS } from "../src/lib/camera/idleSpin.ts";
import type { IDLE_RESET_DELAY_MS, NIGHTLY_RELOAD_HOUR } from "../src/lib/overlay/idleReset.ts";
import type { Settings } from "../src/lib/overlay/settings.ts";
import type * as App from "./app.ts";

/** A place with a pin on the map, holding its activities, as the app groups them. */
export type MapLocation = Awaited<ReturnType<typeof App.mapLocations>>[number];

declare global {
  interface Window {
    /** The app's own modules (see app.ts), put there by openMap. */
    __app: typeof App;
    /** The app's map store, put there by openMap. */
    __store: typeof App.useMapStore;
    /** The app's settings store, put there by openMap. */
    __settings: typeof App.useSettingsStore;
    /** The places with a pin, in the order the app has them, put there by openMap. */
    __locations: MapLocation[];
  }
}

export const APP_URL = "http://localhost:5173/";

/**
 * What the app saves in localStorage. Node can't load the app's modules, so these are
 * copies, typed by the originals: tsc fails if one changes and these don't.
 */
export const SAVED: {
  settings: typeof SETTINGS_STORAGE_KEY;
  settingsVersion: typeof SETTINGS_VERSION;
  language: typeof LANGUAGE_STORAGE_KEY;
} = { settings: "erasmus-map-settings", settingsVersion: 1, language: "erasmus-map-language" };

/** The app's timings the scripts work around, copied and typed like SAVED. */
export const TIMING: {
  idleSpinMs: typeof IDLE_SPIN_DELAY_MS;
  idleResetMs: typeof IDLE_RESET_DELAY_MS;
  nightlyReloadHour: typeof NIGHTLY_RELOAD_HOUR;
} = { idleSpinMs: 10_000, idleResetMs: 180_000, nightlyReloadHour: 4 };

/** The settings as settingsStore saves them. */
export type SavedSettings = StorageValue<Partial<Settings>>;

/** Forgets what earlier runs saved, so the page starts from the defaults (in Danish). */
export function forgetSaved(page: Page, what: readonly ("settings" | "language")[]) {
  return page.evaluate(
    (keys) => keys.forEach((key) => localStorage.removeItem(key)),
    what.map((w) => SAVED[w]),
  );
}

/** The output folder: the first argument, or e2e/shots/<name>/ next to this file. */
export function outDir(name: string) {
  const dir = process.argv[2] ?? fileURLToPath(new URL(`./shots/${name}/`, import.meta.url));
  mkdirSync(dir, { recursive: true });
  return dir.replace(/[\\/]$/, "");
}

/** The browsers launch() started, for stop() to close. */
const browsers = new Set<Browser>();

/**
 * Ends the script as failed: prints `error`, closes the browsers (or gives up on them
 * after 10 s, as a crashed one may never answer) and exits with 1. Only the first error
 * is printed: closing the browsers fails whatever the script was still waiting for.
 */
let stopping = false;
async function stop(error: unknown) {
  if (stopping) return;
  stopping = true;
  console.error(error);
  const timeout = new Promise((resolve) => setTimeout(resolve, 10_000));
  await Promise.race([Promise.allSettled([...browsers].map((b) => b.close())), timeout]);
  process.exit(1);
}

/**
 * Starts headless Chrome. Software GL (SwiftShader) by default, so it runs the same
 * on any machine; `gpu: true` uses the real GPU, for smooth burst screenshots.
 *
 * If the script then throws, the browser is closed and the script exits with 1. (An
 * open browser would otherwise keep Node running until something kills it.)
 */
export async function launch({ gpu = false }: { gpu?: boolean } = {}) {
  if (process.listenerCount("uncaughtException") === 0) process.on("uncaughtException", stop);
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: gpu
      ? ["--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11"]
      : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  browsers.add(browser);
  browser.on("disconnected", () => browsers.delete(browser));
  return browser;
}

/** For the pages openMap opened: whether it's loading them now, and if reloads are expected. */
const watched = new WeakMap<Page, { opening: boolean; reloads: boolean }>();

/**
 * Stops the script if the page loads again by itself, after openMap: then window.__store
 * and the rest are gone, and every check after it would fail with an error that hides
 * why. Most likely Vite reloaded it after a file changed (another session editing while
 * the scripts run), or the app's recovery did (lib/reload.ts) after an error. The page's
 * last errors go into the message, for the second case.
 */
function watchForReloads(page: Page, reloads: boolean) {
  const state = watched.get(page);
  if (state) {
    Object.assign(state, { opening: true, reloads });
    return state;
  }
  const fresh = { opening: true, reloads };
  watched.set(page, fresh);
  const recent: string[] = [];
  const note = (line: string) => recent.push(line) > 10 && recent.shift();
  page.on("console", (m) => m.type() === "error" && note(`[error] ${m.text()}`));
  page.on("pageerror", (e) => note(`[pageerror] ${e.message}`));
  page.on("framenavigated", (frame) => {
    if (frame !== page.mainFrame() || fresh.opening || fresh.reloads) return;
    const why = recent.length
      ? `Its last errors:\n  ${recent.join("\n  ")}`
      : "No errors before it.";
    void stop(
      new Error(
        `The page loaded again by itself, so the check can't go on. Most likely Vite ` +
          `reloaded it after a file changed, or the app's recovery reloaded it. ${why}`,
      ),
    );
  });
  return fresh;
}

/** Collects console errors (and warnings, with `warnings`) and uncaught page errors. */
export function collectErrors(page: Page, { warnings = false }: { warnings?: boolean } = {}) {
  const errors: string[] = [];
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
export function shiftClock(page: Page, time: string) {
  return page.addInitScript((start) => {
    const RealDate = Date;
    const offset = start - RealDate.now();
    // Two casts tsc can't check, and why they hold: TypeScript won't spread a union of
    // argument lists into Date's overloads, and a class can't be called without `new`,
    // so it isn't a whole DateConstructor. The app only uses new Date(), Date.now()
    // and Date.parse().
    window.Date = class extends RealDate {
      constructor(...args: ConstructorParameters<DateConstructor> | []) {
        super(...((args.length ? args : [RealDate.now() + offset]) as [number]));
      }
      static now() {
        return RealDate.now() + offset;
      }
    } as DateConstructor;
  }, Date.parse(time));
}

/**
 * Opens the map, waits for it to settle, and puts the app's own modules (see app.ts)
 * on window.__app, with its map and settings stores on window.__store and
 * window.__settings, and the places with a pin on window.__locations.
 *
 * The idle spin is switched off, as it would turn the globe in the middle of a check;
 * `spin: true` leaves it as it is. The idle reset is paused (window.__pauseIdleReset),
 * as a check changes the map without touching it and may run past the reset's delay;
 * `idleReset: true` leaves it on.
 *
 * If the page then loads again by itself, the script stops (watchForReloads), unless
 * the check expects it to: `reloads: true`. Calling openMap again is fine.
 */
export async function openMap(
  page: Page,
  settleMs = 6000,
  {
    spin = false,
    idleReset = false,
    reloads = false,
  }: { spin?: boolean; idleReset?: boolean; reloads?: boolean } = {},
) {
  const watch = watchForReloads(page, reloads);
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30000 });
  await page.waitForTimeout(settleMs);
  await page.evaluate(
    async ({ spin, idleReset }) => {
      window.__pauseIdleReset = !idleReset;
      // From the dev server's root, which tsc maps to the files (tsconfig.e2e.json).
      window.__app = await import("/e2e/app.ts");
      window.__store = window.__app.useMapStore;
      window.__settings = window.__app.useSettingsStore;
      if (!spin) window.__settings.getState().setSetting("idleSpin", false);
      window.__locations = await window.__app.mapLocations();
    },
    { spin, idleReset },
  );
  watch.opening = false;
}

/**
 * Finds a place with exactly `count` activities, for a check that depends on it (one
 * activity opens its activity panel by itself; more show chips). Fails if there is none.
 */
export function locationWith(page: Page, count: number) {
  return page.evaluate((count) => {
    const location = window.__locations.find((l) => l.activities.length === count);
    if (!location) throw new Error(`No place on the map with ${count} activities`);
    return { id: location.id, position: location.position };
  }, count);
}

/**
 * Waits until the view switch has finished: no switch path and the morph at its end.
 * Under software GL a switch can take several seconds, so fixed waits aren't enough.
 */
export const waitForSwitch = (page: Page) =>
  page.waitForFunction(
    () => {
      const s = window.__store.getState();
      return s.switchPath === null && s.morphProgress === (s.view === "flat" ? 1 : 0);
    },
    null,
    { timeout: 30000 },
  );

/**
 * The 2D/3D toggle, by its label in either language ("Skift til 2D-visning", "Switch to
 * 3D view").
 */
export const viewToggle = (page: Page) =>
  page.getByRole("button", { name: /Skift til \dD|Switch to \dD/ });

/**
 * Switches a two-sided toggle (the 2D/3D or DA/EN one) with a tap on its other side, the
 * one its label names. A tap on the side that's already on does nothing.
 */
export async function switchToggle(button: Locator, { touch = false }: { touch?: boolean } = {}) {
  const right = /3D|English/.test((await button.getAttribute("aria-label")) ?? "");
  const { width, height } = await boxOf(button);
  const position = { x: width * (right ? 0.75 : 0.25), y: height / 2 };
  await (touch ? button.tap({ position }) : button.click({ position }));
}

/**
 * The touch events the scripts send through the Chrome DevTools Protocol
 * (Input.dispatchTouchEvent).
 */
export type TouchType = "touchStart" | "touchMove" | "touchEnd";

/** Where an element is on the screen. Throws if it isn't shown. */
export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error(`Not on the screen: ${locator}`);
  return box;
}

export const log = (label: string, value: unknown) =>
  console.log(label.padEnd(34), JSON.stringify(value));
