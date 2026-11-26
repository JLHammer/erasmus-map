// The DA/EN button: starts in Danish, switches the interface and the content to
// English, keeps English after a reload, and switches back. Prints what it finds
// after each step and saves screenshots.
import {
  APP_URL,
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchSlider,
  viewToggle,
} from "./common.mjs";

const OUT = outDir("language");
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

const languageButton = () =>
  page.getByRole("button", { name: /Switch to English|Skift til dansk/ });
/** What the screen shows: <html lang>, the tab title, the buttons, and the info panel. */
async function snapshot() {
  await page.getByRole("button", { name: "Information" }).click();
  await page.waitForTimeout(500);
  const result = {
    htmlLang: await page.evaluate(() => document.documentElement.lang),
    title: await page.title(),
    languageButton: await languageButton().textContent(),
    viewToggle: await viewToggle(page).getAttribute("aria-label"),
    infoTitle: await page.locator("#info-panel h2").textContent(),
    infoText: (await page.locator("#info-panel").textContent()).slice(0, 120),
    closeLabel: await page.locator("#info-panel button").first().getAttribute("aria-label"),
  };
  await page.locator("#info-panel button").first().click();
  return result;
}

log("start (Danish)", await snapshot());
await page.screenshot({ path: `${OUT}/1-danish.png` });

await switchSlider(languageButton());
await page.waitForTimeout(1500);
log("after EN", await snapshot());
await page.screenshot({ path: `${OUT}/2-english.png` });

await page.goto(APP_URL);
await page.waitForSelector("canvas", { timeout: 30000 });
await page.waitForTimeout(3000);
log("after reload", await snapshot());

await switchSlider(languageButton());
await page.waitForTimeout(1500);
log("after DA", await snapshot());
await page.screenshot({ path: `${OUT}/3-danish-again.png` });

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
