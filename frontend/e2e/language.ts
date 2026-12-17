// The DA/EN button: starts in Danish, switches the interface and the content to
// English, keeps English after a reload, and switches back. Prints what it finds
// after each step and saves screenshots.
import {
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
} from "./common.ts";

const OUT = outDir("language");
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

const languageButton = () =>
  page.getByRole("button", { name: /Switch to English|Skift til dansk/ });
/** What the screen shows: <html lang>, the tab title, the buttons, and the info panel. */
async function snapshot() {
  await page.getByRole("button", { name: "Information", exact: true }).click();
  await page.waitForTimeout(500);
  const result = {
    htmlLang: await page.evaluate(() => document.documentElement.lang),
    title: await page.title(),
    languageButton: await languageButton().textContent(),
    viewToggle: await viewToggle(page).getAttribute("aria-label"),
    infoTitle: await page.locator("#info-panel h2").textContent(),
    infoText: ((await page.locator("#info-panel").textContent()) ?? "").slice(0, 120),
    closeLabel: await page.locator("#info-panel button").first().getAttribute("aria-label"),
  };
  await page.locator("#info-panel button").first().click();
  return result;
}

const danish = await snapshot();
log("start (Danish)", danish);
checkThat("starts in Danish", danish.htmlLang, "da");
await page.screenshot({ path: `${OUT}/1-danish.png` });

await switchToggle(languageButton());
await page.waitForTimeout(1500);
const english = await snapshot();
log("after EN", english);
checkThat("switched to English", english.htmlLang, "en");
checkThat("the info panel in English too", english.infoTitle !== danish.infoTitle, true);
await page.screenshot({ path: `${OUT}/2-english.png` });

await openMap(page, 3000);
checkThat("English kept after a reload", await snapshot(), english);

await switchToggle(languageButton());
await page.waitForTimeout(1500);
checkThat("back to Danish, as at the start", await snapshot(), danish);
await page.screenshot({ path: `${OUT}/3-danish-again.png` });

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
