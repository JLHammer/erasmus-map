// The news drawer (ui/NewsPanel.tsx, lib/overlay/newsDrawer.ts): open from the start against
// the left, top and bottom edges, with the news button, DA/EN, © and the left dock's
// icon beside it and the map moved over into the space that's left. An item opened
// and back, shut and opened again from the news button, in English, the credits
// beside it, closed by a location expanding and opened again by the idle reset. Then
// a narrow screen, where it opens over the map and nothing moves. Saves a screenshot of each.
import {
  boxOf,
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
  outDir,
  placement,
} from "./common.ts";

const OUT = outDir("news");
const browser = await launch();
const VIEWPORT = { width: 1920, height: 1080 };
const page = await (await browser.newContext({ viewport: VIEWPORT })).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
const { SCREEN_MARGIN_PX, PANEL_WIDTH_PX, PANEL_TOP_PX, PANEL_BOTTOM_PX } = await placement(page);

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
  language: (await boxOf(page.getByRole("button", { name: /Switch to English|Skift til dansk/ })))
    ?.x,
  credits: (await boxOf(page.getByRole("button", { name: /^(kreditering|credits)$/i })))?.x,
  dockIcon: (await boxOf(page.locator("#dock-button-left")))?.x,
});
/**
 * The zoom pill's middle, which should sit under the globe's: the screen's middle plus
 * the shift.
 */
/** The middle of the zoom pill: the zoom group and, beside it, the spin button. */
const zoomMiddle = async () => {
  const box = await boxOf(page.getByRole("group", { name: /^zoom$/i }).locator(".."));
  return box && Math.round(box.x + box.width / 2);
};

/** The buttons beside the drawer: all right of it, or all back in the left corner. */
const buttonsRightOf = async (x: number) => {
  const { panel: _, ...buttons } = await lefts();
  return Object.values(buttons).every((left) => left >= x);
};
const buttonsInCorner = async () => {
  const { panel: _, ...buttons } = await lefts();
  return Object.values(buttons).every((left) => left < 100);
};

check("open at start", await panel.isVisible());
const bounds = await boxOf(panel);
checkThat("flush with the left, top and bottom", bounds, {
  x: 0,
  y: 0,
  width: PANEL_WIDTH_PX,
  height: VIEWPORT.height,
});
check("the buttons beside the drawer", await buttonsRightOf(bounds.width), await lefts());
const shift = await viewShift();
check("map shifted", shift > 0, shift);
checkThat(
  "zoom under the globe (the middle + shift)",
  await zoomMiddle(),
  Math.round(VIEWPORT.width / 2 + shift),
);
checkThat(
  "no close button in the drawer",
  await panel.getByRole("button", { name: /^luk$|^close$/i }).count(),
  0,
);
check("has items", (await panel.locator("li").count()) > 0);
await shot("1-list");

await panel.locator("li button").first().click();
await shot("2-article");

await page.getByRole("button", { name: /^tilbage$|^back$/i }).click();
await shot("3-back-to-list");

await newsButton.click();
await page.waitForTimeout(300);
await shot("4a-closing-halfway", 0);
check("closed", !(await newsOpen()));
await page.waitForTimeout(500);
check("hidden once shut", !(await panel.isVisible()));
check("the buttons back in the corner", await buttonsInCorner(), await lefts());
checkThat("map back in the middle", await viewShift(), 0);
checkThat("zoom back in the middle", await zoomMiddle(), 960);
await shot("4-closed");

await newsButton.click();
check("reopened", await newsOpen());

await page.getByRole("button", { name: /english/i }).click();
await shot("5-english", 1500);
await panel.locator("li button").nth(1).click();
await shot("6-article-english");

await page.getByRole("button", { name: /^(kreditering|credits)$/i }).click();
const creditsLeft = (await boxOf(page.locator("#credits-panel"))).x;
check("credits beside the news", (await newsOpen()) && creditsLeft >= bounds.width, creditsLeft);
await shot("7-credits-beside");
await page.getByRole("button", { name: /^(kreditering|credits)$/i }).click();

// The flat map fits the space beside the drawer.
await page.evaluate(() => window.__store.getState().setView("flat"));
await shot("8-flat", 3000);
await page.evaluate(() => window.__store.getState().setView("globe"));
await page.waitForTimeout(2500);

const locationId = await page.evaluate(() => window.__locations[0]!.id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), locationId);
check("closed by a location expanding", !(await newsOpen()));

await page.evaluate(() => window.__store.getState().resetView());
check("open again after the idle reset", await newsOpen());
await shot("9-after-reset", 2500);

// Narrow: over the map, below the buttons, and nothing moves.
const NARROW = { width: 800, height: 1000 };
await page.setViewportSize(NARROW);
await page.waitForTimeout(800);
const narrow = await boxOf(panel);
// A panel at the screen's margin, between the rows of buttons at the top and bottom.
checkThat("narrow: a panel below the buttons", narrow, {
  x: SCREEN_MARGIN_PX,
  y: PANEL_TOP_PX,
  width: PANEL_WIDTH_PX,
  height: NARROW.height - PANEL_TOP_PX - PANEL_BOTTOM_PX,
});
check("narrow: the buttons stay in the corner", await buttonsInCorner(), await lefts());
checkThat("narrow: the map doesn't move", await viewShift(), 0);
await shot("10-narrow");

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
