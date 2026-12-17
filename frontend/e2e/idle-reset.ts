// The idle reset and the nightly reload (lib/overlay/idleReset.ts, hooks/useIdleReset.ts). Three
// minutes after the last touch the panels go back to how they start: from the flat map
// with the information panel and the sky calendar open, a sky moment picked and the spin
// switched off, the map folds back into the globe over the same spot, the news list
// opens, the sky comes back to now and the spin comes back on. Not
// before the three minutes; only once per quiet spell; not while a dock is open; and
// a zoom on the globe goes back to the default over the same spot. Then the nightly
// reload at 04:00, which waits until nobody uses the screen. Instead of waiting, each
// check moves the last touch back in time.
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
// The real GPU: under software GL the view switch takes far longer.
const browser = await launch({ gpu: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();
const errors = collectErrors(page);
// The spin is switched off (openMap), which the reset switches back on.
await openMap(page, 4000, { idleReset: true });

/** Just past the idle reset's delay. */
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
      info: s.rightPanel === "info",
      news: s.newsOpen,
      settings: s.rightPanel === "settings",
      calendar: s.calendarOpen,
      skyOffset: s.skyTimeOffsetMs,
      docks: s.docksOpen,
      spin: window.__settings.getState().idleSpin,
      center: [+s.center.lat.toFixed(2), +s.center.lng.toFixed(2)] as const,
      altitude: +s.altitude.toFixed(3),
    };
  });
/** Switches the spin off again, so the globe holds still for the next check. */
const spinOff = () => store(() => window.__settings.getState().setSetting("idleSpin", false));

const start = await snapshot();
log("at start", start);

// From the flat map, dragged away from home, with the information panel and the sky
// calendar open and a sky moment picked: midsummer midday.
await store(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await store(() => window.__store.getState().setCamera({ center: { lat: 40, lng: -3 } }));
await page.waitForTimeout(500);
await store(() => {
  const s = window.__store.getState();
  s.setPanelOpen("info", true);
  s.setCalendarOpen(true);
  s.setSkyTime(new Date(2027, 5, 21, 12, 0));
});
const flat = await snapshot();
log("flat, over Spain", flat);
await idleFor(TIMING.idleResetMs - 10_000);
await page.waitForTimeout(2500);
log(`after ${(TIMING.idleResetMs - 7500) / 1000} s: not yet`, await snapshot());
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(1500);
await waitForSwitch(page);
log("spin back on", (await snapshot()).spin);
await spinOff();
await page.waitForTimeout(500);
const reset = await snapshot();
log(`after ${PAST_RESET_MS / 1000} s: reset`, reset);
log(
  "globe over the same spot, not home, at the default zoom",
  reset.view === "globe" &&
    Math.abs(reset.center[0] - flat.center[0]) < 1 &&
    Math.abs(reset.center[1] - flat.center[1]) < 1 &&
    reset.altitude === start.altitude,
);
log("sky calendar closed, sky back to now", !reset.calendar && reset.skyOffset === 0);
await page.screenshot({ path: `${OUT}/after-reset.png` });

// Once per quiet spell: something opened without a touch stays open.
await store(() => window.__store.getState().setPanelOpen("settings", true));
await page.waitForTimeout(2500);
log("only once: settings still open", (await snapshot()).settings);

// Not while a dock is open; once it has closed by itself, the reset follows.
await store(() => {
  const s = window.__store.getState();
  s.setPanelOpen("settings", false);
  s.setPanelOpen("news", false);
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

// Zoomed and turned on the globe with the spin on and the panels as they start: back to
// the default zoom over the same spot. Reduced motion keeps the spin from turning the
// globe while it's watched, and lands the zoom at once.
await page.evaluate(() => {
  window.__settings.getState().setSetting("idleSpin", true);
  window.__settings.getState().setSetting("reduceMotion", true);
});
await store(() => {
  const s = window.__store.getState();
  s.setCamera({ center: { lat: 10, lng: -60 }, altitude: s.altitude * 0.6 });
});
const zoomed = await snapshot();
await idleFor(PAST_RESET_MS);
await page.waitForTimeout(2500);
const after = await snapshot();
log("zoomed and turned", { zoomed, after });
log(
  "same spot, default zoom",
  after.center.join() === zoomed.center.join() && after.altitude === start.altitude,
);
await page.evaluate(() => window.__settings.getState().setSetting("reduceMotion", false));
log("errors", errors);
await context.close();

// The nightly reload: a page opened half a minute before 04:00 reloads soon after, but only
// once nobody has touched the screen for the idle reset's delay.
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
  () => nightPage.evaluate(() => window.__store?.getState().claimTouch()).catch(() => {}),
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
