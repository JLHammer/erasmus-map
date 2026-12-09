// The map's status line (ui/MapStatus.tsx, lib/overlay/contentStatus.ts): how soon it says
// the activities couldn't be loaded, that it keeps saying so through going offline and
// a refetch, that it goes once they load after all (also after React Query's retries
// have run out), what it says when there are none, and that a normal load says
// nothing. Saves a screenshot of each.
//
// The failing cases open the page without openMap, which waits for the activities.
// Offline is the browser's offline and online events, which React Query listens to,
// not a cut network: that would cut off the dev server too.
import type { Page, Route } from "playwright-core";

import { APP_URL, collectErrors, launch, log, openMap, outDir } from "./common.ts";

const OUT = outDir("content-status");
const browser = await launch();

/** The activities query (sanity/groq/activities.ts). It's in the URL, with its spaces as +. */
const isActivities = (route: Route) =>
  decodeURIComponent(route.request().url()).includes('_type+==+"activity"');

/** A fresh page at 1280×720, with `handle` answering the requests to Sanity. */
async function open(handle?: (route: Route) => unknown) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  if (handle) await page.route(/sanity\.io/, handle);
  const errors = collectErrors(page);
  return { context, page, errors };
}

/** What the status line says now ("" for nothing). */
const statusText = (page: Page) => page.getByRole("status").evaluate((el) => el.textContent ?? "");

/** Seconds from now until the status line says something, or null within `withinMs`. */
async function secondsUntilStatus(page: Page, withinMs: number) {
  const start = Date.now();
  return page
    .waitForFunction(() => document.querySelector('[role="status"]')?.textContent, null, {
      timeout: withinMs,
    })
    .then(() => Math.round((Date.now() - start) / 100) / 10)
    .catch(() => null);
}

/** Every line the status said within `ms`, sampled every 100 ms in the page. */
const statusesOver = (page: Page, ms: number) =>
  page.evaluate(async (ms) => {
    const seen = new Set<string>();
    const start = performance.now();
    while (performance.now() - start < ms) {
      seen.add(document.querySelector('[role="status"]')?.textContent ?? "(no status element)");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return [...seen];
  }, ms);

const fire = (page: Page, type: "offline" | "online") =>
  page.evaluate((type) => window.dispatchEvent(new Event(type)), type);

// 1–3. Sanity can't be reached, then can.
{
  let blocked = true;
  const { context, page, errors } = await open((route) =>
    blocked ? route.abort("internetdisconnected") : route.continue(),
  );
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30_000 });
  log("1. unreachable: status after canvas (s)", await secondsUntilStatus(page, 15_000));
  log("   it says", await statusText(page));
  // Long enough for the globe to load, so the shot shows the status over the map.
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/1-error.png` });

  // Offline, then back online, which refetches: it may never go blank meanwhile.
  const seen = statusesOver(page, 6000);
  await page.waitForTimeout(1000);
  await fire(page, "offline");
  await page.waitForTimeout(2000);
  await fire(page, "online");
  log("2. offline and back: it said", await seen);

  // Back online, React Query tries again at once, unless it's waiting between two
  // retries: then it tries when that wait ends (up to 16 s, 1–2–4–8–16 s apart).
  blocked = false;
  await fire(page, "offline");
  await fire(page, "online");
  const start = Date.now();
  const cleared = await page
    .waitForFunction(() => !document.querySelector('[role="status"]')?.textContent, null, {
      timeout: 40_000,
    })
    .then(() => Math.round((Date.now() - start) / 100) / 10)
    .catch(() => null);
  log("3. reachable again: clears after (s)", cleared);
  log("   it says", await statusText(page));
  log(
    "   places with a pin",
    await page.evaluate(async () => (await (await import("/e2e/app.ts")).mapLocations()).length),
  );
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/3-loaded.png` });
  // The aborted requests log errors of their own; only the app's are of interest.
  log(
    "   page errors",
    errors.filter((e) => !e.includes("ERR_INTERNET_DISCONNECTED")),
  );
  await context.close();
}

// 4. No activities right now.
{
  const { context, page, errors } = await open((route) =>
    isActivities(route)
      ? route.fulfill({ json: { ms: 1, query: "", result: [] } })
      : route.continue(),
  );
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30_000 });
  log("4. none: status after canvas (s)", await secondsUntilStatus(page, 15_000));
  log("   it says", await statusText(page));
  // Long enough for the globe to load, so the shot shows the status over the map.
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/4-empty.png` });
  log("   page errors", errors);
  await context.close();
}

// 5. Sanity down past React Query's retries (about 31 s) while the network stays up,
// then back without an online event: the retry every RETRY_WITHOUT_DATA_MS (30 s)
// should fill the map well before the next 5-minute refresh.
{
  let blocked = true;
  const { context, page, errors } = await open((route) =>
    blocked ? route.abort("connectionrefused") : route.continue(),
  );
  await page.goto(APP_URL);
  await page.waitForSelector("canvas", { timeout: 30_000 });
  await page.waitForTimeout(40_000);
  log("5. retries run out: it says", await statusText(page));
  blocked = false;
  const start = Date.now();
  const cleared = await page
    .waitForFunction(() => !document.querySelector('[role="status"]')?.textContent, null, {
      timeout: 60_000,
    })
    .then(() => Math.round((Date.now() - start) / 100) / 10)
    .catch(() => null);
  log("   back: clears after (s)", cleared);
  log(
    "   page errors",
    errors.filter((e) => !e.includes("ERR_CONNECTION_REFUSED")),
  );
  await context.close();
}

// 6. A normal load says nothing.
{
  const { context, page, errors } = await open();
  await openMap(page, 3000);
  log("6. normal load: it says", await statusText(page));
  log("   places with a pin", await page.evaluate(() => window.__locations.length));
  log("   page errors", errors);
  await context.close();
}

await browser.close();
