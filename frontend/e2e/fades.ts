// The quick fades of the dock's switches (lib/map/fade.ts): samples the map's picture every
// frame while each layer is switched off and on again, and logs how far it has changed
// (0 = as before, 1 = done) at a few moments. A cut would show only 0 and 1. Then a
// switch tapped again halfway, the pins with an expanded location (its chips or activity panel
// fade along, can't be tapped at once, and it collapses after the fade), and the
// "Reduce motion" setting, which cuts.
import type { KeyOfKind } from "../src/lib/overlay/settings.ts";
import { check, checkNoErrors, collectErrors, finish, launch, openMap } from "./common.ts";

type SwitchKey = KeyOfKind<"switch">;
/** One change for __sample: `at` ms after the start, the switch `key` turned `on` or off. */
type Change = readonly [at: number, key: SwitchKey, on: boolean];
/** How much the whole picture changed, and [ms, share of that] for every frame sampled. */
interface Sample {
  whole: number;
  curve: [ms: number, changed: number][];
}

declare global {
  interface Window {
    /** Turns a switch setting on or off. */
    __set: (key: SwitchKey, on: boolean) => void;
    /** Runs `changes`, and samples the picture every frame for `ms`. */
    __sample: (changes: readonly Change[], ms: number) => Promise<Sample>;
  }
}

const browser = await launch();

async function open() {
  const page = await (
    await browser.newContext({ viewport: { width: 1280, height: 720 } })
  ).newPage();
  const errors = collectErrors(page);
  await openMap(page, 4000);
  await page.evaluate(async () => {
    window.__settings.getState().resetSettings();
    window.__set = (key, on) => window.__settings.getState().setSetting(key, on);
    window.__set("idleSpin", false);
    window.__set("graticule", true);
    window.__set("sunTime", true);

    const canvas = document.querySelector("canvas");
    if (!canvas) throw new Error("No map canvas");
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    const context = copy.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("No 2D canvas to copy the map onto");
    const read = () => {
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, copy.width, copy.height).data;
    };
    // After the map has drawn this frame: asked for in between frames, so it runs after
    // R3F's own callback, while the picture is still there to read.
    const nextFrame = () =>
      new Promise<{ now: number; data: Uint8ClampedArray }>((resolve) =>
        setTimeout(() => requestAnimationFrame((now) => resolve({ now, data: read() }))),
      );
    const difference = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i]! - b[i]!); // same size
      return sum;
    };
    /**
     * Runs `changes` ([ms, key, on]), and returns [ms, how far it has changed] for every
     * frame sampled.
     */
    window.__sample = async (changes, ms) => {
      const before = (await nextFrame()).data;
      const start = performance.now();
      for (const [at, key, on] of changes) setTimeout(() => window.__set(key, on), at);
      const frames: { now: number; data: Uint8ClampedArray }[] = [];
      while (performance.now() - start < ms) frames.push(await nextFrame());
      const last = frames.at(-1);
      if (!last) throw new Error(`No frame within ${ms} ms`);
      const after = last.data;
      const whole = difference(before, after);
      return {
        whole,
        curve: frames.map(({ now, data }): Sample["curve"][number] => [
          Math.round(now - start),
          Math.round((difference(before, data) / Math.max(1, whole)) * 100) / 100,
        ]),
      };
    };
  });
  await page.waitForTimeout(800);
  return { page, errors };
}

/** When it first changed and when it was done, with the steps in between. */
function summary({ whole, curve }: Sample) {
  const between = curve.filter(([, d]) => d > 0.03 && d < 0.97);
  return {
    whole,
    stepsBetween: between.map(([, d]) => d),
    doneAtMs: curve.find(([, d]) => d >= 0.97)?.[0],
  };
}

/**
 * A fade, not a jump: the picture changes over several frames, and is done within the
 * sample's 600 ms.
 */
function checkFades(label: string, { whole, stepsBetween, doneAtMs }: ReturnType<typeof summary>) {
  check(label, whole > 0 && stepsBetween.length >= 3 && doneAtMs !== undefined, {
    whole,
    steps: stepsBetween.length,
    doneAtMs,
  });
}

const { page, errors } = await open();
const sample = (changes: Change[], ms = 600) =>
  page.evaluate(([changes, ms]) => window.__sample(changes, ms), [changes, ms] as const);

// Looking at the far side from the sun, so it and the moon aren't behind the globe.
const turnTo = (body: "sun" | "moon") =>
  page.evaluate((body) => {
    const { subsolarPoint, sublunarPoint } = window.__app;
    const point = (body === "sun" ? subsolarPoint : sublunarPoint)(new Date());
    window.__store.setState({
      center: { lat: 20 - point.lat, lng: ((point.lng + 360) % 360) - 180 },
    });
  }, body);
const home = await page.evaluate(() => window.__store.getState().center);

for (const key of [
  "coastlines",
  "borders",
  "clouds",
  "heatmap",
  "graticule",
  "sunTime",
  "labels",
  "pins",
  "stars",
  "sun",
  "moon",
] as const) {
  if (key === "sun" || key === "moon") await turnTo(key);
  await page.waitForTimeout(500);
  checkFades(`${key} off: fades out`, summary(await sample([[0, key, false]])));
  checkFades(`${key} on: fades in`, summary(await sample([[0, key, true]])));
}
await page.evaluate((center) => window.__store.setState({ center }), home);
await page.waitForTimeout(500);

// Measured against the end, which is the start again, so it goes up and back to about 0.
const { whole, curve } = await sample([
  [0, "coastlines", false],
  [60, "coastlines", true],
]);
const differences = curve.slice(0, 16).map(([, d]) => Math.round(d * Math.max(1, whole)));
const peak = Math.max(...differences);
check(
  "tapped again at 60 ms: turns round and fades back",
  peak > 0 && differences.at(-1)! < peak * 0.05,
  differences,
);

// An expanded location: its overlays fade, and it collapses only when they have.
const id = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await page.waitForTimeout(800);
const collapsing = await page.evaluate(async () => {
  const overlay = [...document.querySelectorAll("div")].find(
    (d) => d.style.pointerEvents === "auto" && d.style.opacity !== "",
  );
  if (!overlay) return "no overlay";
  window.__set("pins", false);
  const steps: [string, string, number, boolean][] = [];
  const start = performance.now();
  while (performance.now() - start < 400) {
    await new Promise(requestAnimationFrame);
    const { opacity, pointerEvents } = overlay.style;
    steps.push([
      Number(opacity).toFixed(2),
      pointerEvents,
      window.__store.getState().expandedLocationIds.length,
      overlay.isConnected,
    ]);
  }
  const seen = new Set<string>();
  return steps.map(String).filter((s) => !seen.has(s) && seen.add(s));
});
// Each step: opacity, pointer events, locations expanded, overlay still on the page.
check(
  "pins off with one expanded: fades with taps off, then collapses",
  Array.isArray(collapsing) &&
    collapsing.length > 2 &&
    collapsing.slice(0, -1).every((step) => step.endsWith(",none,1,true")) &&
    collapsing.at(-1) === "0.00,none,0,false",
  collapsing,
);
await page.evaluate(() => window.__set("pins", true));
checkNoErrors(errors);

const still = await open();
await still.page.evaluate(() => window.__set("reduceMotion", true));
const instant = summary(
  await still.page.evaluate(() => window.__sample([[0, "coastlines", false]], 600)),
);
check(
  "reduce motion: coastlines off at once",
  instant.stepsBetween.length === 0 && (instant.doneAtMs ?? Infinity) < 100,
  instant,
);
checkNoErrors(still.errors);
await finish(browser);
