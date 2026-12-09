// Burst screenshots of the 2D/3D switch, on the real GPU: from Aalborg, the north
// limit, the equator, a panned flat map, and with the "Reduce motion" setting (a cut).
import type { Settings } from "../src/lib/overlay/settings.ts";
import {
  collectErrors,
  launch,
  openMap,
  outDir,
  SAVED,
  switchToggle,
  viewToggle,
} from "./common.ts";

const OUT = outDir("switch-burst");
const browser = await launch({ gpu: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = collectErrors(page);
await openMap(page, 6000); // texture, lines and Sanity data
console.log(
  "webgl:",
  await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl && ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "no debug info";
  }),
);

const shot = (name: string) => page.screenshot({ path: `${OUT}/${name}.png` });

/** A slow drag with a pause before release, so it doesn't flick. */
async function drag(dx: number, dy: number) {
  const x = 800,
    y = 450;
  await page.mouse.move(x, y);
  await page.mouse.down();
  const steps = 40;
  for (let i = 1; i <= steps; i++)
    await page.mouse.move(x + (dx * i) / steps, y + (dy * i) / steps);
  await page.waitForTimeout(200);
  await page.mouse.up();
  await page.waitForTimeout(800);
}

/** Presses the toggle and screenshots as fast as possible until the switch is over. */
async function burst(name: string, seconds = 3.2) {
  const t0 = Date.now();
  await switchToggle(viewToggle(page));
  let i = 0;
  while (Date.now() - t0 < seconds * 1000) {
    const ms = String(Date.now() - t0).padStart(4, "0");
    await shot(`${name}-${String(i++).padStart(2, "0")}-${ms}ms`);
  }
  await page.waitForTimeout(400);
  await shot(`${name}-zz-end`);
  console.log(name, "frames:", i);
}

await shot("a-aalborg-rest");
await burst("b-aalborg-to2d");
await burst("c-aalborg-to3d");

await drag(0, 400); // north to the 70° limit
await shot("d-north-rest");
await burst("e-north-to2d");
await burst("f-north-to3d");

await drag(0, -900); // back south past the equator
await drag(0, 120);
await shot("g-equator-rest");
await burst("h-equator-to2d");
await drag(-700, 0); // pan east on the flat map
await shot("i-flat-panned-rest");
await burst("j-flat-panned-to3d");

// Reduced motion: a fresh page with the setting saved on.
await page.evaluate((key) => {
  const json = localStorage.getItem(key);
  if (!json) throw new Error("The settings weren't saved");
  const saved: unknown = JSON.parse(json);
  if (typeof saved !== "object" || saved === null || !("state" in saved)) {
    throw new Error(`The saved settings aren't { state, version }: ${json}`);
  }
  if (typeof saved.state !== "object" || saved.state === null) {
    throw new Error(`The saved settings' state isn't an object: ${json}`);
  }
  Object.assign(saved.state, { reduceMotion: true } satisfies Partial<Settings>);
  localStorage.setItem(key, JSON.stringify(saved));
}, SAVED.settings);
await openMap(page, 5000);
await shot("k-reduced-rest");
await burst("l-reduced-to2d", 1.2);

console.log("errors:", errors.length ? errors.slice(0, 10) : "none");
console.log(`Screenshots in ${OUT}`);
await browser.close();
