// Recovery from errors (lib/reload.ts, ui/ErrorBoundary.tsx): the page is dark before
// the app has loaded; a render crash outside the map, an uncaught error and an
// unhandled rejection each reload the page, the next one in a run waiting longer; a
// harmless ResizeObserver message doesn't; and offline it waits for the server
// before reloading, instead of leaving the browser's error page.
import type { Page } from "playwright-core";

import {
  APP_TITLE,
  APP_URL,
  check,
  checkThat,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
} from "./common.ts";

const browser = await launch();

/** Checks a reload came `from` to `to` seconds after its error (lib/reload.ts: 5 s, then 30 s). */
const checkReload = (label: string, seconds: number | null, from: number, to: number) =>
  check(
    `${label}: reload after ${from}–${to} s`,
    seconds !== null && seconds >= from && seconds <= to,
    seconds,
  );

/** A fresh tab (its own sessionStorage, so no earlier reloads count). */
async function open() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await openMap(page, 3000, { reloads: true });
  return { context, page, errors };
}

/** Seconds until the page reloads after `action`, or null within `withinMs`. */
async function reloadsAfter(page: Page, action: () => Promise<unknown>, withinMs: number) {
  const start = Date.now();
  const reloaded = page
    .waitForEvent("framenavigated", { timeout: withinMs })
    .then(() => Math.round((Date.now() - start) / 100) / 10)
    .catch(() => null);
  await action();
  const seconds = await reloaded;
  if (seconds !== null) await openMap(page, 2000, { reloads: true }).catch(() => {});
  return seconds;
}

// Before the app's own code: the page background from index.html alone.
{
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/src/main.tsx", (route) => route.abort());
  await page.goto(APP_URL);
  checkThat(
    "dark background without the app",
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    "rgb(12, 17, 30)",
  );
  await context.close();
}

const a = await open();
checkThat(
  "ResizeObserver message: no reload",
  await reloadsAfter(
    a.page,
    () =>
      a.page.evaluate(() =>
        window.dispatchEvent(
          new ErrorEvent("error", {
            message: "ResizeObserver loop completed with undelivered notifications.",
          }),
        ),
      ),
    7000,
  ),
  null,
);
checkReload(
  "render crash in the dock",
  await reloadsAfter(
    a.page,
    async () => {
      // @ts-expect-error A value the app never sets, so the dock crashes as it renders.
      await a.page.evaluate(() => window.__store.setState({ docksOpen: null }));
      await a.page.waitForTimeout(500);
      log("  the page meanwhile", {
        root: await a.page.evaluate(() => {
          const root = document.getElementById("root");
          if (!root) throw new Error("No #root in the page");
          return root.childElementCount;
        }),
        background: await a.page.evaluate(() => getComputedStyle(document.body).backgroundColor),
      });
    },
    15_000,
  ),
  3,
  10,
);
checkReload(
  "then an uncaught error, waiting longer",
  await reloadsAfter(
    a.page,
    () =>
      a.page.evaluate(() =>
        setTimeout(() => {
          throw new Error("recovery check");
        }),
      ),
    45_000,
  ),
  20,
  45,
);
await a.context.close();

const b = await open();
checkReload(
  "unhandled rejection",
  await reloadsAfter(
    b.page,
    () => b.page.evaluate(() => void Promise.reject(new Error("recovery check"))),
    15_000,
  ),
  3,
  10,
);
await b.context.close();

const c = await open();
await c.context.setOffline(true);
const offline = reloadsAfter(
  c.page,
  () =>
    c.page.evaluate(() =>
      setTimeout(() => {
        throw new Error("recovery check");
      }),
    ),
  60_000,
);
await c.page.waitForTimeout(12_000);
checkThat("offline: still on the page", await c.page.evaluate(() => document.title), APP_TITLE);
await c.context.setOffline(false);
const online = await offline;
check("back online: reloads, not before", online !== null && online > 12, online);
await c.context.close();
await finish(browser);
