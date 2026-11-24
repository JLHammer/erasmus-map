// The debug tools (ui/DebugButton.tsx, ui/DebugPanel.tsx, scene/debug/): the bug
// button beside the gear, debug mode on with the specs readout filling in, the
// antimeridian overlay switched on, the readout in English, the specs switched off,
// debug mode off, and off again after a reload. Saves a screenshot of each.
//
// Needs the dev server (the debug tools aren't in the real build). Runs on the real
// GPU, so the GPU timer and the graphics card's name are the machine's own.
import { collectErrors, launch, log, openMap, outDir } from "./common.mjs";

const OUT = outDir("debug");
const browser = await launch({ gpu: true });
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
// Starts in Danish, whatever an earlier run saved.
await page.evaluate(() => localStorage.removeItem("erasmus-map-language"));
await openMap(page, 4000);

async function shot(name, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#debug-panel");
// Danish or English, so the steps work in either language.
const bug = page.getByRole("button", { name: /^(debugtilstand|debug mode)$/i });
const tool = (name) => panel.getByRole("button", { name, exact: true });
/** The value next to a label in the readout. */
const value = (label) =>
  panel.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd");

log("bug button visible", await bug.isVisible());
log("off at start", (await bug.getAttribute("aria-pressed")) === "false");
log("panel hidden at start", !(await panel.isVisible()));
await shot("1-off");

await bug.click();
log("on", (await bug.getAttribute("aria-pressed")) === "true");
await page.waitForTimeout(1500);
log("FPS", await value(/^billeder pr\. sekund$/i).textContent());
log("draw calls", await value(/^draw calls$/i).textContent());
log("GPU per frame", await value(/^gpu pr\. billede$/i).textContent());
log("graphics card", await value(/^grafikkort$/i).textContent());
await shot("2-specs");

await tool("Antimeridian").click();
log("antimeridian on", (await tool("Antimeridian").getAttribute("aria-pressed")) === "true");
await shot("3-antimeridian", 1500);

await page.getByRole("button", { name: /english/i }).click();
log("readout in English", await value(/^frames per second$/i).isVisible());
await shot("4-english");

await tool("Specs").click();
log("specs off", !(await panel.locator("dl").count()));
await shot("5-specs-off");

await bug.click();
log("debug off hides the panel", !(await panel.isVisible()));

await bug.click();
log("switches kept", {
  specs: await tool("Specs").getAttribute("aria-pressed"),
  antimeridian: await tool("Antimeridian").getAttribute("aria-pressed"),
});

await openMap(page, 4000);
log("off after a reload", (await bug.getAttribute("aria-pressed")) === "false");

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
