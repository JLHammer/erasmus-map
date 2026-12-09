// Performance check: how long a frame takes on this machine's real graphics card, in
// fixed scenes and with each layer off in turn, compared with this device's last saved
// run. Each device has its own folder in e2e/benchmarks/, with one file per saved run,
// so the folder is the device's history too.
//
// Dev only. It builds the app exactly as it's deployed (no debug tools) into
// e2e/shots/perf/ (git-ignored) and serves it to its own headless Chrome, so nothing
// here is in the app and the dev server isn't needed. The pages are answered under
// APP_URL's origin, which the Sanity project already allows (CORS).
//
// It measures in two ways:
//
// - Frame time: the frame rate limit is off, so a frame takes as long as the hardware
//   needs, with the browser's own drawing (e.g. the panels' blur) included, which the
//   specs readout's GPU time leaves out. Use it to compare versions. Drawing as fast as
//   it can also floods the graphics card's queue, so now and then Chrome stalls for a
//   second or more (measured 7 Dec 2026). Those stalls show in p99 but never happen at
//   the screen's own pace, so don't read them as stutter.
// - Smoothness: the same zoom-out and view switches at the screen's own pace (60 frames
//   a second), as the kiosk runs, counting the frames that took over 33 ms (one frame
//   missed) and over 50 ms (two or more). That's the stutter a visitor would see.
//
// It's headless, so the kiosk's own frame rate on its screen can differ: use it to
// compare versions, and the specs readout to check the kiosk.
//
// Other programs using the graphics card or the processor spoil the numbers, so it
// checks before and after, and refuses to start (Windows only). Close the map's tabs
// and let other scripts finish first.
//
//   npm run perf                      compare with this device's last saved run
//   npm run perf -- --save            save this run too, to compare the next ones with
//   npm run perf -- --device=kiosk    name the device's folder (otherwise its hardware does)
//   npm run perf -- --quick           1080p, one round, without the layers
//   npm run perf -- --force           run on a busy machine (never saved)
//   npm run perf -- --high-gpu        the faster graphics card, on a machine with two
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { cpus, release, totalmem, version } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium, type Browser, type Page } from "playwright-core";
import { build } from "vite";

import type { Settings } from "../src/lib/overlay/settings.ts";
import {
  APP_URL,
  collectErrors,
  SAVED,
  shiftClock,
  switchToggle,
  viewToggle,
  type SavedSettings,
} from "./common.ts";

/** What three.js asked WebGL to draw, counted by countDraws. */
interface Draws {
  calls: number;
  triangles: number;
}
/** One measurement of a scene: the mean and 99th percentile frame time, and one frame's draws. */
interface Frame extends Draws {
  ms: number;
  p99: number;
}
/** A scene's numbers over all rounds, as saved. */
interface Result extends Frame {
  spread: number;
}
/** How smooth a scene is at the screen's own pace: frames over 33 and 50 ms, and the longest. */
interface Smoothness {
  frames: number;
  over33: number;
  over50: number;
  longest: number;
}
/** A saved run, as in e2e/benchmarks/. Runs before 7 Dec 2026 have no smoothness. */
interface SavedRun {
  date: string;
  commit: string;
  setup: Record<string, string | number>;
  otherPrograms: { gpu: number; cpu: number } | null;
  results: Record<string, Result>;
  smoothness?: Record<string, Smoothness>;
}
interface Size {
  name: string;
  viewport: { width: number; height: number };
}
/** How openApp starts the app: settings saved before it loads, and a style sheet after. */
interface AppOptions {
  settings?: Partial<Settings>;
  css?: string;
  settleMs?: number;
}
/** A layer switched off for one measurement, named for the results. */
interface Layer extends AppOptions {
  name: string;
}

declare global {
  interface Window {
    /** The running totals of countDraws. */
    __draws: Draws;
  }
}

const flag = (name: string) => process.argv.includes(`--${name}`);
const QUICK = flag("quick");
const FORCE = flag("force");
const SAVE = flag("save");
const DEVICE = process.argv.find((arg) => arg.startsWith("--device="))?.split("=")[1];

const FRONTEND = fileURLToPath(new URL("..", import.meta.url));
const DIST = fileURLToPath(new URL("./shots/perf/dist", import.meta.url));
const BENCHMARKS = fileURLToPath(new URL("./benchmarks", import.meta.url));

/** Same sun, moon and stars in every run. */
const CLOCK = "2026-06-21T10:00:00Z";
/** How often each resolution is measured. The median counts. */
const ROUNDS = QUICK ? 1 : 3;
/** Rounds for the layers. Each layer is one page load per round. */
const LAYER_ROUNDS = 2;
/** How long each scene is measured. */
const MEASURE_MS = 3000;
/** From opening the page until everything has loaded and settled. */
const SETTLE_MS = 6000;
/** Until the idle spin has started: longer than IDLE_SPIN_DELAY_MS (lib/camera/idleSpin.ts). */
const SPIN_WAIT_MS = 13_000;
/**
 * After zooming back out, before the switch to 2D: the zoom glides on for a moment, and
 * the switch should be measured on its own, as a visitor starts it from rest.
 */
const ZOOM_SETTLE_MS = 3000;
/** How long the smoothness scenes are watched: the zoom-out glides on after the wheel. */
const SMOOTH_ZOOM_MS = 6000;
const SMOOTH_SWITCH_MS = 4000;
/** One missed frame at 60 frames a second, and two. */
const MISSED_ONE_MS = 33.4;
const MISSED_TWO_MS = 50;
/** More frames over 50 ms than the last saved run by more than this counts as worse. */
const MORE_HITCHES = 2;

/** A scene counts as changed past both of these, so noise on a fast frame isn't flagged. */
const CHANGED_SHARE = 0.1;
const CHANGED_MS = 0.3;
/** A frame at 60 frames per second, and the part of it to stay within, for headroom. */
const FRAME_BUDGET_MS = 1000 / 60;
const COMFORTABLE_MS = FRAME_BUDGET_MS * 0.75;
/** Other programs may use this much (per cent) of a graphics card or the processor. */
const MAX_OTHER_GPU = 10;
const MAX_OTHER_CPU = 30;

/** The size the layers are measured at. */
const FULL_HD: Size = { name: "1080p", viewport: { width: 1920, height: 1080 } };
const SIZES: Size[] = QUICK
  ? [FULL_HD]
  : [FULL_HD, { name: "4K", viewport: { width: 3840, height: 2160 } }];

/** What's switched off, one at a time. The settings are those in lib/overlay/settings.ts. */
const LAYERS: Layer[] = [
  { name: "coastlines", settings: { coastlines: false } },
  { name: "borders", settings: { borders: false } },
  { name: "clouds", settings: { clouds: false } },
  { name: "labels", settings: { labels: false } },
  { name: "pins", settings: { pins: false } },
  { name: "stars", settings: { stars: false } },
  { name: "panel blur", css: "* { backdrop-filter: none !important; }" },
];

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  // Only ever called with values, so `middle` (and middle - 1, for an even count) is in range.
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * How much other programs use the busiest graphics card and the processor, in per
 * cent: the average of a few seconds. null where it can't be read. Uses the raw
 * counter classes, whose names don't follow the language of Windows.
 */
function machineLoad() {
  if (process.platform !== "win32") return null;
  const script = `
    $gpu = @(); $cpu = @()
    foreach ($i in 1..5) {
      $cards = @{}
      Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine |
        Where-Object { $_.UtilizationPercentage -gt 0 -and $_.Name -match 'luid_(0x\\w+_0x\\w+)_.*engtype_3D' } |
        ForEach-Object { $cards[$Matches[1]] += [double]$_.UtilizationPercentage }
      $gpu += [double](($cards.Values | Measure-Object -Maximum).Maximum)
      $cpu += [double](Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter "Name='_Total'").PercentProcessorTime
      Start-Sleep -Milliseconds 700
    }
    @{ gpu = ($gpu | Measure-Object -Average).Average; cpu = ($cpu | Measure-Object -Average).Average } | ConvertTo-Json -Compress`;
  try {
    const out = execFileSync("powershell.exe", ["-NoProfile", "-Command", script], {
      encoding: "utf8",
    });
    const load: unknown = JSON.parse(out);
    if (
      typeof load !== "object" ||
      load === null ||
      !("gpu" in load) ||
      !("cpu" in load) ||
      typeof load.gpu !== "number" ||
      typeof load.cpu !== "number"
    ) {
      throw new Error(`not { gpu, cpu } in numbers: ${out.trim()}`);
    }
    return { gpu: Math.round(load.gpu), cpu: Math.round(load.cpu) };
  } catch (error) {
    console.warn(
      `Couldn't read the machine's load: ${error instanceof Error ? error.message : error}`,
    );
    return null;
  }
}

type Load = ReturnType<typeof machineLoad>;
const isBusy = (load: Load) =>
  load !== null && (load.gpu > MAX_OTHER_GPU || load.cpu > MAX_OTHER_CPU);
const describe = (load: Load) =>
  load ? `graphics card ${load.gpu} %, processor ${load.cpu} %` : "unknown (not checked)";

function commit() {
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: FRONTEND, encoding: "utf8" }).trim();
  const changed = git("status", "--porcelain", "--", "src", "public", "package-lock.json");
  return git("rev-parse", "--short", "HEAD") + (changed ? " + uncommitted changes" : "");
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/** Answers the page's requests to APP_URL from the build. */
function serveBuild(page: Page) {
  return page.route(`${APP_URL}**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    const file = resolve(
      DIST,
      `.${pathname === "/" ? "/index.html" : decodeURIComponent(pathname)}`,
    );
    if (!file.startsWith(DIST + sep) || !existsSync(file)) return route.fulfill({ status: 404 });
    await route.fulfill({
      body: await readFile(file),
      contentType: CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
    });
  });
}

/** Counts what each frame draws, as three.js calls WebGL. */
function countDraws() {
  const counts: Draws = { calls: 0, triangles: 0 };
  window.__draws = counts;
  const gl = WebGL2RenderingContext.prototype;
  /**
   * `vertices` and `instances` are where those counts are in the call's arguments. The
   * draw calls all take only numbers (the mode first, then counts and offsets), so tsc
   * accepts the wrapper in place of each of them.
   */
  const wrap = (
    name: "drawElements" | "drawArrays" | "drawElementsInstanced" | "drawArraysInstanced",
    vertices: number,
    instances?: number,
  ) => {
    const original = gl[name];
    gl[name] = function (this: WebGL2RenderingContext, ...args: number[]) {
      counts.calls++;
      if (args[0] === this.TRIANGLES) {
        // The draw call's own arguments, so both indexes are in range.
        counts.triangles += (args[vertices]! / 3) * (instances ? args[instances]! : 1);
      }
      Reflect.apply(original, this, args);
    };
  };
  wrap("drawElements", 1);
  wrap("drawArrays", 2);
  wrap("drawElementsInstanced", 1, 4);
  wrap("drawArraysInstanced", 2, 3);
}

/** The time between frames for `ms`, and what one frame draws. */
function measure(page: Page, ms = MEASURE_MS) {
  return page.evaluate(
    (ms) =>
      new Promise<Frame>((done) => {
        const times: number[] = [];
        let start = 0;
        let before: Draws = { calls: 0, triangles: 0 };
        let previous: number | undefined;
        const frame = (now: number) => {
          // From the first frame, so a wait before it neither shortens the measurement nor
          // counts as draws.
          if (previous === undefined) {
            start = performance.now();
            before = { ...window.__draws };
          } else times.push(now - previous);
          previous = now;
          if (performance.now() - start < ms) return requestAnimationFrame(frame);
          const sorted = [...times].sort((a, b) => a - b);
          const total = times.reduce((sum, t) => sum + t, 0);
          done({
            ms: total / times.length,
            p99: sorted[Math.floor(sorted.length * 0.99)]!, // a run has frames
            calls: Math.round((window.__draws.calls - before.calls) / times.length),
            triangles: Math.round((window.__draws.triangles - before.triangles) / times.length),
          });
        };
        requestAnimationFrame(frame);
      }),
    ms,
  );
}

async function openApp(
  browser: Browser,
  { viewport }: Size,
  { settings = {}, css, settleMs = SETTLE_MS }: AppOptions = {},
) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await serveBuild(page);
  await shiftClock(page, CLOCK);
  await page.addInitScript(countDraws);
  // As settingsStore saves them. What isn't named here starts at its default.
  await page.addInitScript(({ key, saved }) => localStorage.setItem(key, JSON.stringify(saved)), {
    key: SAVED.settings,
    saved: {
      state: { idleSpin: false, ...settings },
      version: SAVED.settingsVersion,
    } satisfies SavedSettings,
  });
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30_000 });
  if (css) await page.addStyleTag({ content: css });
  await page.waitForTimeout(settleMs);
  return { page, errors, close: () => context.close() };
}

async function zoom(page: Page, { viewport }: Size, deltaY: number) {
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  for (let i = 0; i < 14; i++) {
    await page.mouse.wheel(0, deltaY);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(800);
}

async function drag(page: Page, { viewport }: Size, ms: number) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const [x, y] = [viewport.width / 2, viewport.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 30 && Date.now() < end; i++) {
      await page.mouse.move(x - i * 10, y + i * 2);
      await page.waitForTimeout(12);
    }
    await page.mouse.up();
  }
}

/** Every scene once, at one size. `add` takes each scene's name and numbers. */
async function measureScenes(
  browser: Browser,
  size: Size,
  add: (scene: string, numbers: Frame) => void,
) {
  const app = await openApp(browser, size);
  const { page } = app;
  const during = async (action: () => Promise<unknown>) => {
    const measured = measure(page);
    await action();
    return measured;
  };

  add("home", await measure(page));
  add("dragging", await during(() => drag(page, size, MEASURE_MS)));
  await page.waitForTimeout(1500);
  await zoom(page, size, -150);
  add("zoomed in", await measure(page));
  await zoom(page, size, 150);
  await page.waitForTimeout(ZOOM_SETTLE_MS);
  add("switch to 2D", await during(() => switchToggle(viewToggle(page))));
  await page.waitForTimeout(2500);
  add("flat map", await measure(page));
  add("switch to 3D", await during(() => switchToggle(viewToggle(page))));
  await app.close();

  const spin = await openApp(browser, size, {
    settings: { idleSpin: true },
    settleMs: SPIN_WAIT_MS,
  });
  add("idle spin", await measure(spin.page));
  await spin.close();
  return [...app.errors, ...spin.errors];
}

/** Watches the frames for `ms` while `action` runs, at the screen's own pace. */
async function watch(page: Page, ms: number, action: () => Promise<unknown>) {
  const watched = page.evaluate(
    ({ ms, one, two }) =>
      new Promise<Smoothness>((done) => {
        const times: number[] = [];
        let start = -1;
        let previous = -1;
        const frame = (now: number) => {
          if (start < 0) start = now;
          else times.push(now - previous);
          previous = now;
          if (now - start < ms) return requestAnimationFrame(frame);
          done({
            frames: times.length,
            over33: times.filter((t) => t > one).length,
            over50: times.filter((t) => t > two).length,
            longest: Math.round(Math.max(...times)),
          });
        };
        requestAnimationFrame(frame);
      }),
    { ms, one: MISSED_ONE_MS, two: MISSED_TWO_MS },
  );
  await action();
  return watched;
}

/** The zoom-out and the two view switches at the screen's own pace, at 1080p. */
async function measureSmoothness(browser: Browser, add: (scene: string, s: Smoothness) => void) {
  const app = await openApp(browser, FULL_HD);
  const { page } = app;
  await zoom(page, FULL_HD, -150);
  await page.waitForTimeout(1500);
  add("zoom out", await watch(page, SMOOTH_ZOOM_MS, () => zoom(page, FULL_HD, 150)));
  await page.waitForTimeout(ZOOM_SETTLE_MS);
  add("switch to 2D", await watch(page, SMOOTH_SWITCH_MS, () => switchToggle(viewToggle(page))));
  add("switch to 3D", await watch(page, SMOOTH_SWITCH_MS, () => switchToggle(viewToggle(page))));
  await app.close();
  return app.errors;
}

/**
 * Headless Chrome on the real graphics card: `paced` at the screen's own 60 frames a
 * second, otherwise as fast as it can.
 */
function launchChrome({ paced }: { paced: boolean }) {
  return chromium.launch({
    channel: "chrome",
    headless: true,
    args: [
      "--ignore-gpu-blocklist",
      "--enable-gpu",
      // Direct3D 11 only exists on Windows. Elsewhere Chrome picks.
      ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
      ...(paced ? [] : ["--disable-gpu-vsync", "--disable-frame-rate-limit"]),
      ...(flag("high-gpu") ? ["--force_high_performance_gpu"] : []),
    ],
  });
}

const loadBefore = machineLoad();
console.log(`Other programs: ${describe(loadBefore)}`);
let valid = !isBusy(loadBefore);
if (!valid) {
  console.log(
    `Too busy for valid numbers (at most ${MAX_OTHER_GPU} % and ${MAX_OTHER_CPU} %). Close the map's tabs and let other scripts finish.`,
  );
  if (!FORCE) process.exit(1);
}

console.log("Building the app as it's deployed...");
// Vite's own mode and NODE_ENV for a real build, so it's what Netlify would build.
await build({
  root: FRONTEND,
  logLevel: "error",
  build: { outDir: DIST, emptyOutDir: true, chunkSizeWarningLimit: Infinity },
});

const browser = await launchChrome({ paced: false });

const probe = await browser.newPage();
const gpu = await probe.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return String(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
});
await probe.close();
console.log(`Graphics card: ${gpu}`);
if (/SwiftShader|Basic Render|undefined/.test(gpu)) {
  console.log("That isn't a real graphics card, so the numbers would mean nothing.");
  await browser.close();
  process.exit(1);
}

/** A folder name: "Intel(R) Core(TM) i7-9750H" becomes "intel-core-i7-9750h". */
const slug = (text: string) =>
  text
    .replace(/\((R|TM)\)/gi, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/*
 * What the numbers depend on besides the app, saved with them. When one changes, e.g. a
 * new driver, frames can get slower or faster without the app having changed.
 */
const session = await browser.newBrowserCDPSession();
const { gpu: gpuInfo } = await session.send("SystemInfo.getInfo");
await session.detach();
const setup = {
  gpu,
  driver: gpuInfo.devices[0]?.driverVersion || "unknown",
  cpu: cpus()[0]?.model.trim() ?? "unknown",
  memoryGb: Math.round(totalmem() / 1024 ** 3),
  system: `${version()} ${release()}`,
  chrome: browser.version(),
};
// The card's plain name, out of e.g.
// "ANGLE (Intel, Intel(R) UHD Graphics 630 (0x3E9B) Direct3D11 ...)".
const card = gpu.replace(/^ANGLE \([^,]*, /, "").replace(/ (\(0x|Direct3D|OpenGL|Vulkan).*$/, "");
const device = slug(DEVICE || `${setup.cpu.replace(/ (CPU )?@.*$/, "")} ${card}`);
const deviceDir = join(BENCHMARKS, device);
console.log(`Device: ${device}`);

/** Every round's numbers, by "1080p home". */
const samples = new Map<string, Frame[]>();
const add = (key: string, numbers: Frame) =>
  samples.set(key, [...(samples.get(key) ?? []), numbers]);
const errors: string[] = [];

for (let i = 1; i <= ROUNDS; i++) {
  for (const size of SIZES) {
    console.log(`Round ${i} of ${ROUNDS}: ${size.name}`);
    errors.push(
      ...(await measureScenes(browser, size, (scene, n) => add(`${size.name} ${scene}`, n))),
    );
  }
}

if (!QUICK) {
  for (let i = 1; i <= LAYER_ROUNDS; i++) {
    console.log(`Layers, round ${i} of ${LAYER_ROUNDS}`);
    for (const layer of [{ name: "nothing" }, ...LAYERS]) {
      const app = await openApp(browser, FULL_HD, layer);
      add(`without ${layer.name}`, await measure(app.page));
      errors.push(...app.errors);
      await app.close();
    }
  }
}

await browser.close();

/** Every round's smoothness, by "switch to 2D". */
const smoothSamples = new Map<string, Smoothness[]>();
const paced = await launchChrome({ paced: true });
for (let i = 1; i <= ROUNDS; i++) {
  console.log(`Smoothness at 60 fps, round ${i} of ${ROUNDS}`);
  errors.push(
    ...(await measureSmoothness(paced, (scene, s) =>
      smoothSamples.set(scene, [...(smoothSamples.get(scene) ?? []), s]),
    )),
  );
}
await paced.close();

const loadAfter = machineLoad();
if (isBusy(loadAfter)) {
  console.log(`Other programs got busy meanwhile: ${describe(loadAfter)}`);
  valid = false;
}
if (errors.length > 0) {
  console.log("Errors on the page, so something may be missing from the scenes:");
  for (const error of new Set(errors)) console.log(`  ${error}`);
  valid = false;
}

const results = Object.fromEntries(
  [...samples].map(([key, rounds]): [string, Result] => [
    key,
    {
      ms: round(median(rounds.map((n) => n.ms))),
      p99: round(median(rounds.map((n) => n.p99))),
      spread: round(Math.max(...rounds.map((n) => n.ms)) - Math.min(...rounds.map((n) => n.ms))),
      calls: Math.round(median(rounds.map((n) => n.calls))),
      triangles: Math.round(median(rounds.map((n) => n.triangles))),
    },
  ]),
);

const smoothness = Object.fromEntries(
  [...smoothSamples].map(([key, rounds]): [string, Smoothness] => [
    key,
    {
      frames: Math.round(median(rounds.map((s) => s.frames))),
      over33: median(rounds.map((s) => s.over33)),
      over50: median(rounds.map((s) => s.over50)),
      longest: median(rounds.map((s) => s.longest)),
    },
  ]),
);

// The names start with the date and time, so the last one is the newest.
const saved = existsSync(deviceDir)
  ? readdirSync(deviceDir).filter((name) => name.endsWith(".json"))
  : [];
const lastFile = saved.sort().at(-1);
const last: SavedRun | null = lastFile
  ? JSON.parse(readFileSync(join(deviceDir, lastFile), "utf8"))
  : null;
console.log(last ? `\nCompared with ${lastFile}` : "\nNo saved run for this device yet.");
for (const [name, value] of Object.entries(setup)) {
  if (last && last.setup[name] !== value) {
    console.log(
      `Its ${name} was ${last.setup[name]}, now ${value}: a difference may not be the app's.`,
    );
  }
}

let slower = 0;
console.log(
  `\n${"scene".padEnd(22)}${"ms".padStart(8)}${"fps".padStart(6)}${"p99".padStart(8)}${"spread".padStart(8)}${"calls".padStart(7)}${"triangles".padStart(11)}`,
);
const baseline = results["without nothing"];
for (const [key, r] of Object.entries(results)) {
  let note = r.ms > FRAME_BUDGET_MS ? "over 60 fps budget" : r.ms > COMFORTABLE_MS ? "tight" : "";
  if (baseline && key.startsWith("without ") && key !== "without nothing") {
    note = `saves ${round(baseline.ms - r.ms)} ms`;
  }
  const old = last?.results[key];
  if (old) {
    const change = r.ms - old.ms;
    if (Math.abs(change) > Math.max(old.ms * CHANGED_SHARE, CHANGED_MS)) {
      if (change > 0) slower++;
      note += `  ${change > 0 ? "SLOWER" : "faster"} by ${round(Math.abs(change))} ms (was ${old.ms})`;
    }
  }
  console.log(
    `${key.padEnd(22)}${r.ms.toFixed(2).padStart(8)}${(1000 / r.ms).toFixed(0).padStart(6)}${r.p99.toFixed(1).padStart(8)}${r.spread.toFixed(2).padStart(8)}${String(r.calls).padStart(7)}${String(r.triangles).padStart(11)}  ${note}`,
  );
}

console.log(
  `\nSmoothness at 60 fps, 1080p (median of ${ROUNDS}; a frame over 33 ms misses one, over 50 ms two or more)`,
);
console.log(
  `${"scene".padEnd(22)}${"frames".padStart(8)}${">33ms".padStart(8)}${">50ms".padStart(8)}${"longest".padStart(9)}`,
);
for (const [key, s] of Object.entries(smoothness)) {
  let note = "";
  const old = last?.smoothness?.[key];
  if (old && s.over50 > old.over50 + MORE_HITCHES) {
    slower++;
    note = `  MORE HITCHES (was ${old.over50} over 50 ms)`;
  } else if (old && s.over50 < old.over50 - MORE_HITCHES) {
    note = `  fewer hitches (was ${old.over50} over 50 ms)`;
  }
  console.log(
    `${key.padEnd(22)}${String(s.frames).padStart(8)}${String(s.over33).padStart(8)}${String(s.over50).padStart(8)}${`${s.longest} ms`.padStart(9)}${note}`,
  );
}

if (!valid) console.log("\nINVALID: see above. Don't draw conclusions from these numbers.");
if (last && valid) {
  console.log(`\n${slower} scenes slower or less smooth than the last saved run.`);
}
if (SAVE) {
  if (!valid || QUICK) {
    console.log("\nNot saved: only full, valid runs are.");
  } else {
    const date = new Date().toISOString();
    const name = `${date.slice(0, 16).replace("T", "-").replace(":", "")}.json`;
    const run: SavedRun = {
      date,
      commit: commit(),
      setup,
      otherPrograms: loadBefore,
      results,
      smoothness,
    };
    mkdirSync(deviceDir, { recursive: true });
    writeFileSync(join(deviceDir, name), `${JSON.stringify(run, null, 2)}\n`);
    console.log(`\nSaved as e2e/benchmarks/${device}/${name}`);
  }
}
process.exitCode = !valid || slower > 0 ? 1 : 0;
