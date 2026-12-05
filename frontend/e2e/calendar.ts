// The clock and sky calendar (ui/SkyCalendar.tsx): the clock on its button showing the
// real time and day; the calendar closed at start; opened from that button at the top
// centre; a day and a time picked, which moves the sky and shows the picked day on the
// button beside the clock, which keeps the real time; "Now" back to the real time; Escape and a
// touch outside closing it; the clock and month in English; and the idle reset putting
// the sky back. Saves a screenshot of each step.
import { collectErrors, forgetSaved, launch, log, openMap, outDir, shiftClock } from "./common.ts";

const OUT = outDir("calendar");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
// A fixed morning, so the calendar's month and the picked day are the same every run.
await shiftClock(page, "2026-12-03T10:00:00+01:00");
await openMap(page, 4000);
await forgetSaved(page, ["language"]);
await openMap(page, 4000);

// Headless WebGL draws a few frames a second, so a transition takes far longer than
// its 0.2 s: settle for long enough, and wait for the card to go rather than reading
// it at once.
async function shot(name: string, settleMs = 2000) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

/** The sky's moment as local "YYYY-MM-DD HH:MM", from the store's offset. */
const skyTime = () =>
  page.evaluate(() => {
    const d = new Date(Date.now() + window.__store.getState().skyTimeOffsetMs);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
const offset = () => page.evaluate(() => window.__store.getState().skyTimeOffsetMs);

const card = page.locator("#sky-calendar");
const button = page.getByRole("button", { name: /^(vælg dato|pick a date)/i });
const closed = () =>
  card
    .waitFor({ state: "detached", timeout: 10_000 })
    .then(() => true)
    .catch(() => false);

/** What the button shows: the clock, and the sky's moment once one is picked. */
const shownOnButton = () => button.innerText().then((text) => text.replace(/\s+/g, " "));

log("clock at the real time (10.00, Thursday 3 December)", await shownOnButton());
log("closed at start", !(await card.isVisible()));
await button.click();
log("open", await card.isVisible());
log("month shown", await card.locator("[aria-live]").textContent());
log(
  "Now disabled at the real time",
  await card.getByRole("button", { name: /^(nu|now)$/i }).isDisabled(),
);
await shot("1-open");

// Six months on, to midsummer.
for (let i = 0; i < 6; i++)
  await card.getByRole("button", { name: /^(næste måned|next month)$/i }).click();
log("month after six turns", await card.locator("[aria-live]").textContent());
await card.getByRole("button", { name: /\b21\.? (juni|June) 2027(,|$)/i }).click();
log("picked day keeps the time", await skyTime());
await card.locator('input[type="range"]').fill(String(12 * 60));
log("picked midday", await skyTime());
log("button shows the moment", await button.getAttribute("aria-label"));
log("clock keeps the real time, with the picked day", await shownOnButton());
await shot("2-midsummer-midday");

await card.locator('input[type="range"]').fill(String(0));
log("picked midnight", await skyTime());
await shot("3-midsummer-midnight");

await page.keyboard.press("Escape");
log("closed by Escape", await closed());
log("sky stays at the picked moment", (await offset()) !== 0);
await shot("4-closed-picked");

// A touch outside closes it without counting as using the screen, like the one that folds
// a dock away, so it doesn't stop the idle spin; the next touch counts.
const lastTouch = () => page.evaluate(() => window.__store.getState().lastTouchAt);
await button.click();
const touchedAt = await lastTouch();
await page.mouse.click(1600, 900);
log("closed by a touch outside", await closed());
log("that touch doesn't count", (await lastTouch()) === touchedAt);
await page.mouse.click(1600, 900);
log("the next touch does", (await lastTouch()) > touchedAt);

await button.click();
await card.getByRole("button", { name: /^(nu|now)$/i }).click();
log("Now: back to the real time", (await offset()) === 0);
log("month back to this one", await card.locator("[aria-live]").textContent());

// The language toggle is outside the card, so it closes it: open it again.
await page.getByRole("button", { name: /english/i }).click();
await closed();
await button.click();
log("month in English", await card.locator("[aria-live]").textContent());
log("clock in English", await shownOnButton());
await shot("5-english");

await card.getByRole("button", { name: /^(forrige år|previous year)$/i }).click();
await card.getByRole("button", { name: /\b1 December 2025(,|$)/i }).click();
log("a year back", await skyTime());
await page.evaluate(() => window.__store.getState().resetView());
log("idle reset: closed and back to now", (await closed()) && (await offset()) === 0);

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
