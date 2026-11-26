// The quick fades of the dock's switches (lib/fade.ts): samples the map's picture every
// frame while each layer is switched off and on again, and logs how far it has changed
// (0 = as before, 1 = done) at a few moments. A cut would show only 0 and 1. Then a
// switch tapped again halfway, the pins with an expanded location (its chips or info box
// fade along, can't be tapped at once, and it collapses after the fade), and the
// "Reduce motion" setting, which cuts.
import { collectErrors, launch, log, openMap } from "./common.mjs";

// The real GPU: under software GL the map draws about one frame a second.
const browser = await launch({ gpu: true });

async function open() {
  const page = await (
    await browser.newContext({ viewport: { width: 1280, height: 720 } })
  ).newPage();
  const errors = collectErrors(page);
  await openMap(page, 4000);
  await page.evaluate(async () => {
    const url = performance
      .getEntriesByType("resource")
      .map((e) => e.name)
      .find((n) => new URL(n).pathname === "/src/hooks/store/settingsStore.ts");
    const { useSettingsStore } = await import(url);
    useSettingsStore.getState().resetSettings();
    window.__set = (key, on) => useSettingsStore.getState().setSetting(key, on);
    window.__set("idleSpin", false);
    window.__set("graticule", true);

    const canvas = document.querySelector("canvas");
    const copy = new OffscreenCanvas(canvas.width, canvas.height);
    const context = copy.getContext("2d", { willReadFrequently: true });
    const read = () => {
      context.drawImage(canvas, 0, 0);
      return context.getImageData(0, 0, copy.width, copy.height).data;
    };
    // After the map has drawn this frame: asked for in between frames, so it runs after
    // R3F's own callback, while the picture is still there to read.
    const nextFrame = () =>
      new Promise((resolve) =>
        setTimeout(() => requestAnimationFrame((now) => resolve({ now, data: read() }))),
      );
    const difference = (a, b) => {
      let sum = 0;
      for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]);
      return sum;
    };
    /** Runs `changes` ([ms, key, on]), and returns [ms, how far it has changed] for every frame sampled. */
    window.__sample = async (changes, ms) => {
      const before = (await nextFrame()).data;
      const start = performance.now();
      for (const [at, key, on] of changes) setTimeout(() => window.__set(key, on), at);
      const frames = [];
      while (performance.now() - start < ms) frames.push(await nextFrame());
      const after = frames.at(-1).data;
      const whole = difference(before, after);
      return {
        whole,
        curve: frames.map(({ now, data }) => [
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
function summary({ whole, curve }) {
  const between = curve.filter(([, d]) => d > 0.03 && d < 0.97);
  return {
    whole,
    stepsBetween: between.map(([, d]) => d),
    doneAtMs: curve.find(([, d]) => d >= 0.97)?.[0],
  };
}

const { page, errors } = await open();
const sample = (changes, ms = 600) =>
  page.evaluate(([changes, ms]) => window.__sample(changes, ms), [changes, ms]);

// Looking at the far side from the sun, so it and the moon aren't behind the globe.
const turnTo = (body) =>
  page.evaluate(async (body) => {
    const point =
      body === "sun"
        ? (await import("/src/lib/sun.ts")).subsolarPoint(new Date())
        : (await import("/src/lib/moon.ts")).sublunarPoint(new Date());
    window.__store.setState({
      center: { lat: 20 - point.lat, lng: ((point.lng + 360) % 360) - 180 },
    });
  }, body);
const home = await page.evaluate(() => window.__store.getState().center);

for (const key of [
  "coastlines",
  "borders",
  "graticule",
  "labels",
  "pins",
  "stars",
  "sun",
  "moon",
]) {
  if (key === "sun" || key === "moon") await turnTo(key);
  await page.waitForTimeout(500);
  log(`${key} off`, summary(await sample([[0, key, false]])));
  log(`${key} on`, summary(await sample([[0, key, true]])));
}
await page.evaluate((center) => window.__store.setState({ center }), home);
await page.waitForTimeout(500);

// Measured against the end, which is the start again, so it goes up and back to about 0.
const { whole, curve } = await sample([
  [0, "coastlines", false],
  [60, "coastlines", true],
]);
log(
  "tapped again at 60 ms: difference",
  curve.slice(0, 16).map(([, d]) => Math.round(d * Math.max(1, whole))),
);

// An expanded location: its overlays fade, and it collapses only when they have.
const id = await page.evaluate(() => window.__locations[0]._id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await page.waitForTimeout(800);
log(
  "pins off with one expanded",
  await page.evaluate(async () => {
    const overlay = [...document.querySelectorAll("div")].find(
      (d) => d.style.pointerEvents === "auto" && d.style.opacity !== "",
    );
    if (!overlay) return "no overlay";
    window.__set("pins", false);
    const steps = [];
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
    const seen = new Set();
    return steps.map(String).filter((s) => !seen.has(s) && seen.add(s));
  }),
);
await page.evaluate(() => window.__set("pins", true));
log("errors", errors);

const still = await open();
await still.page.evaluate(() => window.__set("reduceMotion", true));
log(
  "reduce motion: coastlines off",
  summary(await still.page.evaluate(() => window.__sample([[0, "coastlines", false]], 600))),
);
log("errors", still.errors);
await browser.close();
