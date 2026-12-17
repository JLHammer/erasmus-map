// The clock and sky calendar (ui/SkyCalendar.tsx): the clock on its button showing the
// real time and day; the calendar closed at start; opened from that button at the top
// centre; a day and a time picked, which moves the sky and shows the picked day on the
// button beside the clock, which keeps the real time; "Now" back to the real time; Escape and a
// touch outside closing it; the clock and month in English; and the idle reset putting
// the sky back. Saves a screenshot of each step.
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
  shiftClock,
} from "./common.ts";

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

checkThat(
  "clock at the real time (10.00, Thursday 3 December)",
  await shownOnButton(),
  "10.00 tors. d. 3. dec.",
);
check("closed at start", !(await card.isVisible()));
await button.click();
check("open", await card.isVisible());
checkThat("month shown", await card.locator("[aria-live]").textContent(), "december 2026");
check(
  "Now disabled at the real time",
  await card.getByRole("button", { name: /^(nu|now)$/i }).isDisabled(),
);
await shot("1-open");

// Six months on, to midsummer.
for (let i = 0; i < 6; i++)
  await card.getByRole("button", { name: /^(næste måned|next month)$/i }).click();
checkThat("month after six turns", await card.locator("[aria-live]").textContent(), "juni 2027");
await card.getByRole("button", { name: /\b21\.? (juni|June) 2027(,|$)/i }).click();
checkThat("picked day keeps the time", await skyTime(), "2027-06-21 10:00");
await card.locator('input[type="range"]').fill(String(12 * 60));
checkThat("picked midday", await skyTime(), "2027-06-21 12:00");
checkThat(
  "button shows the moment",
  await button.getAttribute("aria-label"),
  "Vælg dato og tid for himlen. Klokken er 10.00. Himlen: mandag d. 21. juni, 12.00.",
);
checkThat(
  "clock keeps the real time, with the picked day",
  await shownOnButton(),
  "10.00 man. d. 21. jun.",
);
await shot("2-midsummer-midday");

await card.locator('input[type="range"]').fill(String(0));
checkThat("picked midnight", await skyTime(), "2027-06-21 00:00");
await shot("3-midsummer-midnight");

await page.keyboard.press("Escape");
check("closed by Escape", await closed());
check("sky stays at the picked moment", (await offset()) !== 0);
await shot("4-closed-picked");

// A touch outside closes it without counting as using the screen, like the one that folds
// a dock away, so it doesn't stop the idle spin; the next touch counts.
const lastTouch = () => page.evaluate(() => window.__store.getState().lastTouchAt);
await button.click();
const touchedAt = await lastTouch();
await page.mouse.click(1600, 900);
check("closed by a touch outside", await closed());
check("that touch doesn't count", (await lastTouch()) === touchedAt);
await page.mouse.click(1600, 900);
check("the next touch does", (await lastTouch()) > touchedAt);

await button.click();
await card.getByRole("button", { name: /^(nu|now)$/i }).click();
check("Now: back to the real time", (await offset()) === 0);
checkThat(
  "month back to this one",
  await card.locator("[aria-live]").textContent(),
  "december 2026",
);

// The language toggle is outside the card, so it closes it: open it again.
await page.getByRole("button", { name: /english/i }).click();
await closed();
await button.click();
checkThat("month in English", await card.locator("[aria-live]").textContent(), "December 2026");
checkThat("clock in English", await shownOnButton(), "10:00 Thu 3 Dec");
await shot("5-english");

await card.getByRole("button", { name: /^(forrige år|previous year)$/i }).click();
await card.getByRole("button", { name: /\b1 December 2025(,|$)/i }).click();
const yearBack = await skyTime();
check("a year back", yearBack.startsWith("2025-12-01 "), yearBack);
await page.evaluate(() => window.__store.getState().resetView());
check("idle reset: closed and back to now", (await closed()) && (await offset()) === 0);

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
