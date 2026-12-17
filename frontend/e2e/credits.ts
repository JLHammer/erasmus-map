// The credits panel (ui/CreditsPanel.tsx): closed at start, opened from the © in
// the bottom-left corner beside the open news drawer, in English, the news button
// shutting the drawer and leaving the credits open, and the idle reset closing it. Also
// checks the info panel no longer holds the developer credit. Saves a screenshot of each.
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
/**
 * Whether the news drawer is open, asked from the app: shut, the drawer is only slid out
 * of sight, so Playwright still counts it as visible.
 */
const newsOpen = () => page.evaluate(() => window.__store.getState().newsOpen);
/** Whether the last credit ends inside the panel, so every credit shows without scrolling. */
const allCreditsFit = () =>
  panel.evaluate((el) => {
    const last = [...el.querySelectorAll("dd")].at(-1)!;
    return last.getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom;
  });
// Danish or English, so the steps work in either language.
const button = page.getByRole("button", { name: /^(kreditering|credits)$/i });

check("closed at start", !(await panel.isVisible()));
await button.click();
check("open", await panel.isVisible());
check("news drawer left open", await newsOpen());
check("all credits fit without scrolling", await allCreditsFit());
log("items", await panel.locator("dt").count());
await shot("1-danish");

await page.getByRole("button", { name: /english/i }).click();
checkThat(
  "heading in English",
  await panel.getByRole("heading", { level: 2 }).textContent(),
  "Credits",
);
check("all credits fit without scrolling", await allCreditsFit());
await shot("2-english");

await page.getByRole("button", { name: /^(nyheder|news)$/i }).click();
await page.waitForTimeout(800);
check("news shut, credits still open", !(await newsOpen()) && (await panel.isVisible()));
await shot("3-news-shut");

await panel.getByRole("button", { name: /^(luk|close)$/i }).click();
check("closed by its close button", !(await panel.isVisible()));

await button.click();
await page.evaluate(() => window.__store.getState().resetView());
check("closed by the idle reset", !(await panel.isVisible()));
check("news back after the idle reset", await newsOpen());

await page.getByRole("button", { name: /^information$/i }).click();
check(
  "info panel without the developer credit",
  !(await page
    .locator("#info-panel")
    .getByText(/developed by|udviklet af/i)
    .count()),
);
await shot("3-info-panel");

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
