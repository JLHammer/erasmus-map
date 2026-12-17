// The debug tools (ui/DebugButton.tsx, ui/DebugPanel.tsx, scene/debug/): the bug
// button beside the gear, debug mode on with the specs readout filling in, the
// map seams overlay switched on, the readout in English, the specs switched off,
// the panel making way for the settings, debug mode off, and off again after a
// reload. Saves a screenshot of each.
//
// Needs the dev server (the debug tools aren't in the real build). Runs on the real
// GPU, so the GPU timer and the graphics card's name are the machine's own.
import {
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  forgetSaved,
  launch,
  log,
  openMap,
  outDir,
} from "./common.ts";

const OUT = outDir("debug");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
// Starts in Danish, whatever an earlier run saved.
await forgetSaved(page, ["language"]);
await openMap(page, 4000);

async function shot(name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#debug-panel");
// Danish or English, so the steps work in either language.
const bug = page.getByRole("button", { name: /^(debugtilstand|debug mode)$/i });
const tool = (name: string | RegExp) => panel.getByRole("button", { name, exact: true });
const mapSeams = tool(/^(kortets sømme|map seams)$/i);
/** The value next to a label in the readout. */
const value = (label: RegExp) =>
  panel.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd");

check("bug button visible", await bug.isVisible());
check("off at start", (await bug.getAttribute("aria-pressed")) === "false");
check("panel hidden at start", !(await panel.isVisible()));
await shot("1-off");

await bug.click();
check("on", (await bug.getAttribute("aria-pressed")) === "true");
await page.waitForTimeout(1500);
log("FPS", await value(/^billeder pr\. sekund$/i).textContent());
log("draw calls", await value(/^draw calls$/i).textContent());
log("GPU per frame", await value(/^gpu pr\. billede$/i).textContent());
log("graphics card", await value(/^grafikkort$/i).textContent());
await shot("2-specs");

await mapSeams.click();
check("map seams on", (await mapSeams.getAttribute("aria-pressed")) === "true");
check(
  "map seams legend",
  await panel.getByRole("list", { name: /^(kortets sømme|map seams)$/i }).isVisible(),
);
await shot("3-map-seams", 1500);
await mapSeams.click();

const tapTargets = tool(/^(trykflader|tap targets)$/i);
await tapTargets.click();
check("tap targets on", (await tapTargets.getAttribute("aria-pressed")) === "true");
check(
  "tap targets legend",
  await panel.getByRole("list", { name: /^(trykflader|tap targets)$/i }).isVisible(),
);
await shot("3b-tap-targets");
await tapTargets.click();

const nameBoxes = tool(/^(navnefelter|name boxes)$/i);
await nameBoxes.click();
check("name boxes on", (await nameBoxes.getAttribute("aria-pressed")) === "true");
const listed = await page.evaluate(() => window.__nameBoxes?.length ?? 0);
check("name boxes listed", listed > 0, listed);
await shot("3c-name-boxes");
// Close in, where there are city names and more names compete for room.
await page.mouse.move(960, 540);
await page.mouse.wheel(0, -1500);
await shot("3d-name-boxes-zoomed", 2000);
// The names keep clear of the panels and controls (e.g. the news drawer, this panel and
// the corner buttons), so none is placed under one: 0 expected.
const placement = await page.evaluate(() => {
  const boxes = window.__nameBoxes ?? [];
  const panels = boxes.filter((b) => b.kind === "ui").map((b) => b.box);
  const overlaps = (a: (typeof panels)[number], b: (typeof panels)[number]) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  return {
    panels: panels.length,
    placed: boxes.filter((b) => b.kind === "placed").length,
    underPanels: boxes.filter((b) => b.kind === "placed" && panels.some((p) => overlaps(b.box, p)))
      .length,
  };
});
check("no names placed under panels or controls", placement.underPanels === 0, placement);
await nameBoxes.click();
check(
  "name boxes off clears the list",
  await page.evaluate(() => window.__nameBoxes === undefined),
);
await mapSeams.click();

await page.getByRole("button", { name: /english/i }).click();
check("readout in English", await value(/^frames per second$/i).isVisible());
await shot("4-english");

await tool("Specs").click();
check("specs off", !(await panel.locator("dl").count()));
await shot("5-specs-off");

const gear = page.getByRole("button", { name: /^(indstillinger|settings)$/i });
await gear.click();
check("makes way for the settings", !(await panel.isVisible()));
check("still in debug mode", (await bug.getAttribute("aria-pressed")) === "true");
await gear.click();
check("back after the settings", await panel.isVisible());
await gear.click();
await bug.click();
check("bug button brings it back", await panel.isVisible());
check("and closes the settings", !(await page.locator("#settings-panel").isVisible()));

await bug.click();
check("debug off hides the panel", !(await panel.isVisible()));

await bug.click();
checkThat(
  "switches kept",
  {
    specs: await tool("Specs").getAttribute("aria-pressed"),
    mapSeams: await mapSeams.getAttribute("aria-pressed"),
  },
  { specs: "false", mapSeams: "true" },
);

await openMap(page, 4000);
check("off after a reload", (await bug.getAttribute("aria-pressed")) === "false");

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
