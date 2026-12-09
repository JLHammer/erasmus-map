// The news drawer (ui/NewsPanel.tsx, lib/overlay/newsDrawer.ts): open from the start against
// the left, top and bottom edges, with the news button, DA/EN, © and the left dock's
// icon beside it and the map moved over into the space that's left. An item opened
// and back, shut and opened again from the news button, in English, the credits
// beside it, closed by a location expanding and opened again by the idle reset. Then
// a narrow screen, where it opens over the map and nothing moves. Saves a screenshot of each.
import { boxOf, collectErrors, launch, log, openMap, outDir } from "./common.ts";

const OUT = outDir("news");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);

async function shot(name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const panel = page.locator("#news-panel");
const newsButton = page.getByRole("button", { name: /^nyheder$|^news$/i });
const newsOpen = () => page.evaluate(() => window.__store.getState().newsOpen);
const viewShift = () => page.evaluate(() => window.__store.getState().viewShiftPx);
const lefts = async () => ({
  panel: (await boxOf(panel))?.x,
  news: (await boxOf(newsButton))?.x,
  language: (await boxOf(page.locator("button[data-spin-ignore][lang]")))?.x,
  credits: (await boxOf(page.getByRole("button", { name: /^(kreditering|credits)$/i })))?.x,
  dockIcon: (await boxOf(page.locator("#dock-button-left")))?.x,
});
/**
 * The zoom pill's middle, which should sit under the globe's: the screen's middle plus
 * the shift.
 */
const zoomMiddle = async () => {
  const box = await boxOf(page.getByRole("group", { name: /^zoom$/i }));
  return box && Math.round(box.x + box.width / 2);
};

log("open at start", await panel.isVisible());
log("panel bounds (flush with the left, top and bottom)", await boxOf(panel));
log("beside the drawer", await lefts());
log("map shifted", await viewShift());
log("zoom under the globe (960 + shift)", await zoomMiddle());
log(
  "no close button in the drawer",
  await panel.getByRole("button", { name: /^luk$|^close$/i }).count(),
);
log("items", await panel.locator("li").count());
await shot("1-list");

await panel.locator("li button").first().click();
await shot("2-article");

await page.getByRole("button", { name: /^tilbage$|^back$/i }).click();
await shot("3-back-to-list");

await newsButton.click();
await page.waitForTimeout(300);
await shot("4a-closing-halfway", 0);
log("closed", !(await newsOpen()));
await page.waitForTimeout(500);
log("hidden once shut", !(await panel.isVisible()));
log("back in the corner", await lefts());
log("map back in the middle", await viewShift());
log("zoom back in the middle", await zoomMiddle());
await shot("4-closed");

await newsButton.click();
log("reopened", await newsOpen());

await page.getByRole("button", { name: /english/i }).click();
await shot("5-english", 1500);
await panel.locator("li button").nth(1).click();
await shot("6-article-english");

await page.getByRole("button", { name: /^(kreditering|credits)$/i }).click();
log("credits beside the news", {
  news: await newsOpen(),
  credits: (await boxOf(page.locator("#credits-panel")))?.x,
});
await shot("7-credits-beside");
await page.getByRole("button", { name: /^(kreditering|credits)$/i }).click();

// The flat map fits the space beside the drawer.
await page.evaluate(() => window.__store.getState().setView("flat"));
await shot("8-flat", 3000);
await page.evaluate(() => window.__store.getState().setView("globe"));
await page.waitForTimeout(2500);

const locationId = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), locationId);
log("closed by a location expanding", !(await newsOpen()));

await page.evaluate(() => window.__store.getState().resetView());
log("open again after the idle reset", await newsOpen());
await shot("9-after-reset", 2500);

// Narrow: over the map, below the buttons, and nothing moves.
await page.setViewportSize({ width: 800, height: 1000 });
await page.waitForTimeout(800);
log("narrow: panel bounds", await boxOf(panel));
log("narrow: nothing moves", { ...(await lefts()), shift: await viewShift() });
await shot("10-narrow");

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
