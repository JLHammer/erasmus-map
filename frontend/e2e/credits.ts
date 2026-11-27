// The credits panel (ui/CreditsPanel.tsx): closed at start, opened from the © in
// the bottom-left corner beside the open news drawer, in English, the news button
// shutting the drawer and leaving the credits open, and the idle reset closing it. Also checks the info panel
// no longer holds the developer credit. Saves a screenshot of each.
import { collectErrors, forgetSaved, launch, log, openMap, outDir } from "./common.ts";

const OUT = outDir("credits");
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

const panel = page.locator("#credits-panel");
const newsPanel = page.locator("#news-panel");
// Danish or English, so the steps work in either language.
const button = page.getByRole("button", { name: /^(kreditering|credits)$/i });

log("closed at start", !(await panel.isVisible()));
await button.click();
log("open", await panel.isVisible());
log("news drawer left open", await newsPanel.isVisible());
log("items", await panel.locator("dt").count());
await shot("1-danish");

await page.getByRole("button", { name: /english/i }).click();
log("heading in English", await panel.getByRole("heading", { level: 2 }).textContent());
await shot("2-english");

await page.getByRole("button", { name: /^(nyheder|news)$/i }).click();
await page.waitForTimeout(800);
log("news shut, credits still open", !(await newsPanel.isVisible()) && (await panel.isVisible()));
await shot("3-news-shut");

await panel.getByRole("button", { name: /^(luk|close)$/i }).click();
log("closed by its close button", !(await panel.isVisible()));

await button.click();
await page.evaluate(() => window.__store.getState().resetView());
log("closed by the idle reset", !(await panel.isVisible()));
log("news back after the idle reset", await newsPanel.isVisible());

await page.getByRole("button", { name: /^information$/i }).click();
log(
  "info panel without the developer credit",
  !(await page
    .locator("#info-panel")
    .getByText(/developed by|udviklet af/i)
    .count()),
);
await shot("3-info-panel");

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
