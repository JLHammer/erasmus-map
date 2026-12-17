// The news drawer's edge cases (lib/overlay/newsDrawer.ts), beside the walk-through in news.ts:
// the page and the map sliding as one, turning round mid-slide, reduced motion, the
// screen narrowed and widened again with it open, and no news at all. Saves a
// screenshot of each.
import type { Page } from "playwright-core";

import {
  boxOf,
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  launch,
  openMap,
  outDir,
  placement,
  type Placement,
} from "./common.ts";

const OUT = outDir("news-drawer");
const browser = await launch();

async function open({
  reducedMotion = "no-preference",
  noNews = false,
}: { reducedMotion?: "reduce" | "no-preference"; noNews?: boolean } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    reducedMotion,
  });
  const page = await context.newPage();
  if (noNews) {
    // The news query gets an empty list, as when nothing is published.
    await page.route(/sanity\.io/, (route) =>
      // The query is in the URL, with its spaces as +.
      decodeURIComponent(route.request().url()).includes('_type+==+"news"')
        ? route.fulfill({ json: { ms: 1, query: "", result: [] } })
        : route.continue(),
    );
  }
  const errors = collectErrors(page);
  await openMap(page, 4000);
  return { page, errors, at: drawerPositions(await placement(page)) };
}

const newsButton = (page: Page) => page.getByRole("button", { name: /^nyheder$|^news$/i });
const viewShift = (page: Page) => page.evaluate(() => window.__store.getState().viewShiftPx);
const positions = async (page: Page) => ({
  news: (await newsButton(page).count()) ? (await boxOf(newsButton(page)))?.x : "none",
  language: (await boxOf(page.getByRole("button", { name: /Switch to English|Skift til dansk/ })))
    ?.x,
  credits: (await boxOf(page.getByRole("button", { name: /^(kreditering|credits)$/i })))?.x,
  dockIcon: (await boxOf(page.locator("#dock-button-left")))?.x,
  // The whole pill: the zoom group and, beside it, the spin button.
  zoomMiddle: await boxOf(page.getByRole("group", { name: /^zoom$/i }).locator("..")).then(
    (b) => b && Math.round(b.x + b.width / 2),
  ),
  shift: Math.round(await viewShift(page)),
});
async function shot(page: Page, name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

/*
 * The page and the map as one: the news button is the margin + the drawer's width ×
 * progress from the left, and the map half the drawer × progress, so the two progresses
 * should match through the slide. Sampled in one frame each, in the page.
 */
async function sampleSlide(page: Page) {
  return page.evaluate(async () => {
    const { SCREEN_MARGIN_PX, PANEL_WIDTH_PX } = await import("/src/lib/overlay/placement.ts");
    const button = document.querySelector<HTMLElement>('button[aria-controls="news-panel"]')!;
    const samples: { page: number; map: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < 700) {
      await new Promise(requestAnimationFrame);
      samples.push({
        page: (button.getBoundingClientRect().x - SCREEN_MARGIN_PX) / PANEL_WIDTH_PX,
        map: window.__store.getState().viewShiftPx / (PANEL_WIDTH_PX / 2),
      });
    }
    return samples;
  });
}
const worstGap = (samples: { page: number; map: number }[]) =>
  Math.max(...samples.map((s) => Math.abs(s.page - s.map)));
/** How far apart the page and the map may get mid-slide, as a share of the slide. */
const MAX_GAP = 0.05;

/**
 * Where things are with the drawer shut, on a screen `width` wide: each in its corner,
 * the zoom pill in the middle. Open: the buttons beside the drawer, and the map, with
 * the pill under it, moved over by half the drawer.
 */
function drawerPositions(p: Placement, width = 1920) {
  const shut = {
    news: p.SCREEN_MARGIN_PX,
    language: p.LANGUAGE_TOGGLE_LEFT_PX,
    credits: p.SCREEN_MARGIN_PX,
    dockIcon: p.DOCK_ICON_EDGE_PX,
    zoomMiddle: width / 2,
    shift: 0,
  };
  const drawer = p.PANEL_WIDTH_PX;
  const open = {
    news: shut.news + drawer,
    language: shut.language + drawer,
    credits: shut.credits + drawer,
    dockIcon: shut.dockIcon + drawer,
    zoomMiddle: shut.zoomMiddle + drawer / 2,
    shift: drawer / 2,
  };
  return { shut, open };
}

// 1. Sliding: the page and the map together, shut and open.
{
  const { page, errors, at } = await open();
  checkThat(
    "button has aria-controls",
    await newsButton(page).getAttribute("aria-controls"),
    "news-panel",
  );
  const shutting = sampleSlide(page);
  await newsButton(page).click({ force: true });
  const shut = await shutting;
  check("shutting: sampled over many frames", shut.length > 10, shut.length);
  check("shutting: the page and the map move as one", worstGap(shut) <= MAX_GAP, worstGap(shut));
  checkThat("shut", await positions(page), at.shut);
  const opening = sampleSlide(page);
  await newsButton(page).click({ force: true });
  const opened = await opening;
  check("opening: the page and the map move as one", worstGap(opened) <= MAX_GAP, worstGap(opened));
  checkThat("open", await positions(page), at.open);

  // 2. Turning round mid-slide: shut, and open again a fifth of a second in. Forced,
  // as Playwright otherwise waits for the moving button to stand still.
  await newsButton(page).click();
  await page.waitForTimeout(200);
  // Only the map's shift, at once: measuring everything takes long enough to miss the slide.
  const midway = await viewShift(page);
  check(
    "a fifth of a second into shutting: on the way",
    midway > 0 && midway < at.open.shift,
    midway,
  );
  // Two readings after the click: before it lands, the drawer still shuts a little.
  await newsButton(page).click({ force: true });
  await page.waitForTimeout(100);
  const turning = Number((await positions(page)).news);
  await page.waitForTimeout(100);
  const turned = Number((await positions(page)).news);
  check("turned round: going back out", turned > turning, [turning, turned]);
  await page.waitForTimeout(700);
  checkThat("open again", await positions(page), at.open);

  // 3. Narrowed and widened with the drawer open.
  await page.setViewportSize({ width: 900, height: 1000 });
  await page.waitForTimeout(800);
  // Too narrow to push the map aside: the drawer lies over it.
  checkThat("narrowed to 900: nothing moves", await positions(page), {
    ...at.shut,
    zoomMiddle: 900 / 2,
  });
  await shot(page, "3a-narrowed");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(800);
  checkThat("widened again: beside the drawer", await positions(page), at.open);
  await shot(page, "3b-widened");
  checkNoErrors(errors);
  await page.context().close();
}

// 4. Reduced motion: there at once.
{
  const { page, errors, at } = await open({ reducedMotion: "reduce" });
  checkThat("reduced motion: open", await positions(page), at.open);
  await newsButton(page).click();
  await page.waitForTimeout(60);
  checkThat("reduced motion: shut 60ms after the click", await positions(page), at.shut);
  await newsButton(page).click();
  await page.waitForTimeout(60);
  checkThat("reduced motion: open 60ms after the click", await positions(page), at.open);
  checkNoErrors(errors);
  await page.context().close();
}

// 5. No news: no button, everything in its corner, the map in the middle.
{
  const { page, errors, at } = await open({ noNews: true });
  checkThat("no news: no news button", await newsButton(page).count(), 0);
  checkThat("no news: no drawer", await page.locator("#news-panel").count(), 0);
  checkThat("no news: everything in its corner", await positions(page), {
    ...at.shut,
    news: "none",
    // Where the news button would be.
    language: at.shut.news,
  });
  await shot(page, "5-no-news", 0);
  checkNoErrors(errors);
  await page.context().close();
}

console.log(`Screenshots in ${OUT}`);
await finish(browser);
