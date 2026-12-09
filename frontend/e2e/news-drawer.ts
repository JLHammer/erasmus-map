// The news drawer's edge cases (lib/overlay/newsDrawer.ts), beside the walk-through in news.ts:
// the page and the map sliding as one, turning round mid-slide, reduced motion, the
// screen narrowed and widened again with it open, and no news at all. Saves a
// screenshot of each.
import type { Page } from "playwright-core";

import { boxOf, collectErrors, launch, log, openMap, outDir } from "./common.ts";

const OUT = outDir("news-drawer");
// The real GPU, so the map draws at full speed and keeps up with the page.
const browser = await launch({ gpu: true });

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
  return { page, errors };
}

const newsButton = (page: Page) => page.getByRole("button", { name: /^nyheder$|^news$/i });
const viewShift = (page: Page) => page.evaluate(() => window.__store.getState().viewShiftPx);
const positions = async (page: Page) => ({
  news: (await newsButton(page).count()) ? (await boxOf(newsButton(page)))?.x : "none",
  language: (await boxOf(page.locator("button[data-spin-ignore][lang]")))?.x,
  credits: (await boxOf(page.getByRole("button", { name: /^(kreditering|credits)$/i })))?.x,
  dockIcon: (await boxOf(page.locator("#dock-button-left")))?.x,
  zoomMiddle: await boxOf(page.getByRole("group", { name: /^zoom$/i })).then(
    (b) => b && Math.round(b.x + b.width / 2),
  ),
  shift: Math.round(await viewShift(page)),
});
async function shot(page: Page, name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

/*
 * The page and the map as one: the news button is 16px + 400px × progress from the
 * left, and the map 200px × progress, so the two progresses should match through the
 * slide. Sampled in one frame each, in the page.
 */
async function sampleSlide(page: Page) {
  return page.evaluate(async () => {
    const button = document.querySelector<HTMLElement>('button[aria-controls="news-panel"]')!;
    const samples: { page: number; map: number }[] = [];
    const start = performance.now();
    while (performance.now() - start < 700) {
      await new Promise(requestAnimationFrame);
      samples.push({
        page: (button.getBoundingClientRect().x - 16) / 400,
        map: window.__store.getState().viewShiftPx / 200,
      });
    }
    return samples;
  });
}
const worstGap = (samples: { page: number; map: number }[]) =>
  Math.max(...samples.map((s) => Math.abs(s.page - s.map)));

// 1. Sliding: the page and the map together, shut and open.
{
  const { page, errors } = await open();
  log("button has aria-controls", await newsButton(page).getAttribute("aria-controls"));
  const shutting = sampleSlide(page);
  await newsButton(page).click({ force: true });
  const shut = await shutting;
  log("shutting: frames", shut.length);
  log("shutting: worst gap between page and map (of 1)", worstGap(shut).toFixed(3));
  log("shut", await positions(page));
  const opening = sampleSlide(page);
  await newsButton(page).click({ force: true });
  const opened = await opening;
  log("opening: worst gap between page and map (of 1)", worstGap(opened).toFixed(3));
  log("open", await positions(page));

  // 2. Turning round mid-slide: shut, and open again a fifth of a second in. Forced,
  // as Playwright otherwise waits for the moving button to stand still.
  await newsButton(page).click();
  await page.waitForTimeout(200);
  const midway = await positions(page);
  log("a fifth of a second into shutting", midway);
  await newsButton(page).click({ force: true });
  await page.waitForTimeout(100);
  const after = await positions(page);
  log("turned round: going back out", (after.news ?? 0) > (midway.news ?? 0));
  await page.waitForTimeout(700);
  log("open again", await positions(page));

  // 3. Narrowed and widened with the drawer open.
  await page.setViewportSize({ width: 900, height: 1000 });
  await page.waitForTimeout(800);
  log("narrowed to 900: nothing moves", await positions(page));
  await shot(page, "3a-narrowed");
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForTimeout(800);
  log("widened again: beside the drawer", await positions(page));
  await shot(page, "3b-widened");
  log("console errors", errors);
  await page.context().close();
}

// 4. Reduced motion: there at once.
{
  const { page, errors } = await open({ reducedMotion: "reduce" });
  log("reduced motion: open", await positions(page));
  await newsButton(page).click();
  await page.waitForTimeout(60);
  log("reduced motion: shut 60ms after the click", await positions(page));
  await newsButton(page).click();
  await page.waitForTimeout(60);
  log("reduced motion: open 60ms after the click", await positions(page));
  log("console errors", errors);
  await page.context().close();
}

// 5. No news: no button, everything in its corner, the map in the middle.
{
  const { page, errors } = await open({ noNews: true });
  log("no news: news buttons", await newsButton(page).count());
  log("no news: drawer", await page.locator("#news-panel").count());
  log("no news: positions", await positions(page));
  await shot(page, "5-no-news", 0);
  log("console errors", errors);
  await page.context().close();
}

console.log(`Screenshots in ${OUT}`);
await browser.close();
