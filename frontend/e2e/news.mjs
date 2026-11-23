// The news panel (ui/NewsPanel.tsx): open from the start, an item opened and back,
// closed and opened again from its button, in English, closed by a location
// expanding and opened again by the idle reset. Saves a screenshot of each.
import { collectErrors, launch, log, openMap, outDir } from "./common.mjs";

const OUT = outDir("news");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

async function shot(name, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#news-panel");
const newsOpen = () => page.evaluate(() => window.__store.getState().newsOpen);

log("open at start", await panel.isVisible());
log("items", await panel.locator("li").count());
await shot("1-list");

await panel.locator("li button").first().click();
await shot("2-article");

await page.getByRole("button", { name: /^tilbage$|^back$/i }).click();
await shot("3-back-to-list");

await panel.getByRole("button", { name: /^luk$|^close$/i }).click();
log("closed", !(await newsOpen()));
await shot("4-closed");

await page.getByRole("button", { name: /^nyheder$|^news$/i }).click();
log("reopened", await newsOpen());

await page.getByRole("button", { name: /english/i }).click();
await shot("5-english", 1500);
await panel.locator("li button").nth(1).click();
await shot("6-article-english");

const locationId = await page.evaluate(() => window.__locations[0]._id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), locationId);
log("closed by a location expanding", !(await newsOpen()));

await page.evaluate(() => window.__store.getState().resetView());
log("open again after the idle reset", await newsOpen());
await shot("7-after-reset", 2500);

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
