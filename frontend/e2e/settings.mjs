// The settings panel (ui/SettingsPanel.tsx) and the latitude and longitude lines
// (scene/Graticule.tsx): the panel opened from its gear, the lines switched on (in the
// dock, ui/Dock.tsx, which keeps its switches out of the panel), the
// Advanced page with another step and back, on the flat map, a reload that keeps the
// lines and opens on the main page, "Reset to defaults", and taking turns with the
// information panel and the info box. Debug mode is no longer in it (see debug.mjs). It starts in Danish and switches to
// English half way, so both languages are seen. Saves a screenshot of each.
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.mjs";

const OUT = outDir("settings");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
// Starts from the defaults in Danish, whatever an earlier run saved.
await page.evaluate(() => {
  localStorage.removeItem("erasmus-map-settings");
  localStorage.removeItem("erasmus-map-language");
});
await openMap(page, 4000);

async function shot(name, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#settings-panel");
// Danish or English, so the steps work in either language.
const gear = page.getByRole("button", { name: /^(indstillinger|settings)$/i });
// In the dock, not the panel.
const linesSwitch = page
  .getByRole("toolbar")
  .getByRole("switch", {
    name: /^(vis længde- og breddegrader|show latitude and longitude lines)$/i,
  });
const highlightSwitch = panel.getByRole("switch", { name: /^(fremhæv|highlight)/i });
const advancedRow = panel.getByRole("button", {
  name: /^(avancerede indstillinger|advanced settings)$/i,
});
const backButton = panel.getByRole("button", { name: /^(tilbage|back)$/i });
const heading = () => panel.getByRole("heading", { level: 2 }).textContent();
const saved = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("erasmus-map-settings") ?? "null")?.state);

log("closed at start", !(await panel.isVisible()));
await gear.click();
log("open", await panel.isVisible());
await shot("1-panel");

await linesSwitch.click();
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
log("lines still on after a reload", await linesSwitch.getAttribute("aria-checked"));
log("no debug switch", !(await panel.getByRole("switch", { name: /debug/i }).count()));
await shot("6-after-reload", 1500);

await panel.getByRole("button", { name: /^(nulstil til standard|reset to defaults)$/i }).click();
log("saved after reset", await saved());
await shot("7-reset", 1500);

await page.evaluate(() => window.__store.getState().setInfoOpen(true));
log("info panel closes it", !(await panel.isVisible()));

await gear.click();
await page.evaluate(() => window.__store.getState().selectActivity("any-activity"));
log("info box closes it", !(await panel.isVisible()));

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
