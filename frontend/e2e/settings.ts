// The settings panel (ui/SettingsPanel.tsx) and the latitude and longitude lines
// (scene/Graticule.tsx): the panel opened from its gear, the lines switched on (in the
// dock, ui/Dock.tsx, which keeps its switches out of the panel), the
// Advanced page with another step and back, on the flat map, a reload that keeps the
// lines and opens on the main page, "Reset to defaults", and taking turns with the
// information panel and the activity panel. Debug mode is no longer in it (see debug.ts).
// It starts in Danish and switches to English half way, so both languages are seen. Saves
// a screenshot of each.
import {
  collectErrors,
  forgetSaved,
  launch,
  locationWith,
  log,
  openMap,
  outDir,
  SAVED,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("settings");
// The real GPU: under software GL a frame takes seconds, so the dock's clicks come too early.
const browser = await launch({ gpu: true });
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
// Starts from the defaults in Danish, whatever an earlier run saved.
await forgetSaved(page, ["settings", "language"]);
await openMap(page, 4000);

async function shot(name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#settings-panel");
// Danish or English, so the steps work in either language.
const gear = page.getByRole("button", { name: /^(indstillinger|settings)$/i });
// In the dock, not the panel.
const linesSwitch = page.locator("#dock-right").getByRole("switch", {
  name: /^(vis længde- og breddegrader|show latitude and longitude lines)$/i,
});
const highlightSwitch = panel.getByRole("switch", { name: /^(fremhæv|highlight)/i });
const advancedRow = panel.getByRole("button", {
  name: /^(avancerede indstillinger|advanced settings)$/i,
});
const backButton = panel.getByRole("button", { name: /^(tilbage|back)$/i });
const heading = () => panel.getByRole("heading", { level: 2 }).textContent();
const saved = () =>
  page.evaluate((key) => {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return typeof saved === "object" && saved !== null && "state" in saved ? saved.state : null;
  }, SAVED.settings);

// The lines switch is in the right dock, which is folded until it is opened. The
// settings panel covers it, so it's switched from the keyboard.
const openDock = () => page.evaluate(() => window.__store.getState().setDockOpen("right", true));

log("closed at start", !(await panel.isVisible()));
await gear.click();
log("open", await panel.isVisible());
await shot("1-panel");

log("groups", await panel.getByRole("heading", { level: 3 }).allTextContents());
await openDock();
await linesSwitch.press("Enter");
await shot("2-lines-on", 1500);

log("spacing only on Advanced", !(await panel.getByRole("button", { name: "30°" }).count()));
await advancedRow.click();
log("advanced heading", await heading());
log(
  "no lines switch in the panel",
  !(await panel.getByRole("switch", { name: /længde|latitude/i }).count()),
);
await panel.getByRole("button", { name: "30°" }).click();
await shot("3-advanced-every-30", 1500);

await backButton.click();
log("back on the main page", await heading());
await highlightSwitch.click();
await shot("4-no-highlight", 1500);

await highlightSwitch.click();
await advancedRow.click();
await panel.getByRole("button", { name: "10°" }).click();
await panel.getByRole("slider", { name: /^(synlighed|visibility)$/i }).fill("0.4");
log("saved", await saved());

await page.getByRole("button", { name: /english/i }).click();
log("heading in English", await heading());

await page.evaluate(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await shot("5-flat-every-10", 1500);

await page.evaluate(() => window.__store.getState().resetView());
log("closed by the idle reset", !(await panel.isVisible()));

await openMap(page, 4000);
await gear.click();
log("opens on the main page", await heading());
await openDock();
log("lines still on after a reload", await linesSwitch.getAttribute("aria-checked"));
log("no debug switch", !(await panel.getByRole("switch", { name: /debug/i }).count()));
await shot("6-after-reload", 1500);

await panel.getByRole("button", { name: /^(nulstil til standard|reset to defaults)$/i }).click();
log("saved after reset", await saved());
await shot("7-reset", 1500);

await page.evaluate(() => window.__store.getState().setPanelOpen("info", true));
log("info panel closes it", !(await panel.isVisible()));

await gear.click();
await page.evaluate(() => window.__store.getState().selectActivity("any-activity"));
log("activity panel closes it", !(await panel.isVisible()));

// A location with one activity opens its activity panel by itself, in the panel's place.
await page.evaluate(() => window.__store.getState().selectActivity(null));
await gear.click();
const one = await locationWith(page, 1);
await page.evaluate(
  ({ id, position }) =>
    window.__store.getState().expandLocation(id, { flyTo: position, hasOneActivity: true }),
  one,
);
log("a one-activity location closes it", !(await panel.isVisible()));
await gear.click();
log("and it closes the location", {
  settings: await panel.isVisible(),
  expanded: await page.evaluate(() => window.__store.getState().expandedLocationIds.length),
});

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
