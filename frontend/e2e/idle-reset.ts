// The idle reset and the nightly reload (lib/idleReset.ts, hooks/useIdleReset.ts). A
// minute after the last touch the screen goes back to how it starts: from the flat map
// with the information panel open; not before the minute; only once per quiet spell;
// not while a dock is open; and with the spin on it leaves the turned globe where it
// is but still undoes a zoom. Then the nightly reload at 04:00, which waits until
// nobody uses the screen. Instead of waiting a minute, each check moves the last touch
// back in time.
import {
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  shiftClock,
  TIMING,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("idle-reset");
// The real GPU: under software GL the flight home takes far longer.
const browser = await launch({ gpu: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();
const errors = collectErrors(page);
await openMap(page, 4000, { idleReset: true });

/** Just past the idle reset's minute. */
const PAST_RESET_MS = TIMING.idleResetMs + 1000;
/** Pretends nobody has touched the screen for `ms`. */
const idleFor = (ms: number) =>
  page.evaluate((ms) => window.__store.setState({ lastTouchAt: performance.now() - ms }), ms);
/** Runs `fn` in the page, where it can reach the stores. */
const store = <R>(fn: () => R) => page.evaluate(fn);
const snapshot = () =>
  store(() => {
    const s = window.__store.getState();
    return {
      view: s.view,
      info: s.infoOpen,
      news: s.newsOpen,
      settings: s.settingsOpen,
      docks: s.docksOpen,
      center: [+s.center.lat.toFixed(2), +s.center.lng.toFixed(2)],
      altitude: +s.altitude.toFixed(3),
    };
  });

log("at start", await snapshot());

// From the flat map with the information panel open, the news list closed.
await store(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await store(() => window.__store.getState().setInfoOpen(true));
await idleFor(TIMING.idleResetMs - 10_000);
await page.waitForTimeout(2500);
log(`after ${(TIMING.idleResetMs - 7500) / 1000} s: not yet`, await snapshot());
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(1500);
await waitForSwitch(page);
await page.waitForTimeout(500);
log(`after ${PAST_RESET_MS / 1000} s: reset`, await snapshot());
await page.screenshot({ path: `${OUT}/after-reset.png` });

// Once per quiet spell: something opened without a touch stays open.
await store(() => window.__store.getState().setSettingsOpen(true));
await page.waitForTimeout(2500);
log("only once: settings still open", (await snapshot()).settings);

// Not while a dock is open; once it has closed by itself, the reset follows.
await store(() => {
  const s = window.__store.getState();
  s.setSettingsOpen(false);
  s.setNewsOpen(false);
  s.setDockOpen("right", true);
});
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(2500);
log("dock open: waits", await snapshot());
// The dock closes 30 s after it was last used (ui/Dock.tsx).
await page.waitForFunction(() => !window.__store.getState().docksOpen.right, null, {
  timeout: 40_000,
});
await page.waitForTimeout(2000);
log("dock closed by itself: reset", await snapshot());

// With the spin on: the turned globe stays, a zoom is undone.
await page.evaluate(() => {
  window.__settings.getState().setSetting("idleSpin", true);
  window.__settings.getState().setSetting("reduceMotion", false);
});
await store(() => window.__store.getState().setCamera({ center: { lat: 10, lng: -60 } }));
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(2000);
const turned = await snapshot();
log("spin on, turned: no flight home", turned.center[1] < -50);
await store(() => {
  const s = window.__store.getState();
  s.setCamera({ altitude: s.altitude * 0.6 });
});
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(3500);
log("spin on, zoomed: back to the default zoom", await snapshot());
log("errors", errors);
await context.close();

// The nightly reload: a page opened half a minute before 04:00 reloads soon after, but only
// once nobody has touched the screen for a minute.
const night = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  timezoneId: "Europe/Copenhagen",
});
const nightPage = await night.newPage();
const nightErrors = collectErrors(nightPage);
// Danish winter time, as the context's time zone.
const hourBefore = String(TIMING.nightlyReloadHour - 1).padStart(2, "0");
await shiftClock(nightPage, `2026-11-27T${hourBefore}:59:30+01:00`);
await openMap(nightPage, 3000, { reloads: true });
let reloadedAt: number | null = null;
nightPage.on("framenavigated", (frame) => {
  if (frame === nightPage.mainFrame()) reloadedAt ??= Date.now();
});
const keepTouching = setInterval(
  () =>
    nightPage
      .evaluate(() => window.__store?.getState().noteTouch(performance.now()))
      .catch(() => {}),
  1000,
);
const startedAt = Date.now();
await nightPage.waitForTimeout(35_000);
log(
  `in use past ${String(TIMING.nightlyReloadHour).padStart(2, "0")}:00: no reload`,
  reloadedAt === null,
);
clearInterval(keepTouching);
await nightPage.evaluate(
  (ms) => window.__store.setState({ lastTouchAt: performance.now() - ms }),
  PAST_RESET_MS,
);
await nightPage.waitForTimeout(3000);
log("left alone: reloaded", reloadedAt !== null);
log("seconds after opening", reloadedAt && Math.round((reloadedAt - startedAt) / 1000));
log("errors", nightErrors);
await browser.close();
