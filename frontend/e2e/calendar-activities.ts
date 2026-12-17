// The sky calendar's activities (ui/SkyCalendar.tsx): a dot under each day an activity
// starts on; the list of those starting on the picked day under the time slider,
// and the "no activities" line for a day without; a tap on an activity closing the
// calendar and opening that activity on the map. Saves a screenshot of each step.
import {
  check,
  checkNoErrors,
  collectErrors,
  finish,
  launch,
  log,
  openMap,
  outDir,
} from "./common.ts";

const OUT = outDir("calendar-activities");
const browser = await launch();
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 } })
).newPage();
const errors = collectErrors(page);
await openMap(page, 6000);

async function shot(name: string, settleMs = 2000) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const card = page.locator("#sky-calendar");
const button = page.getByRole("button", { name: /^(vælg dato|pick a date)/i });
await button.click();
await shot("1-open-today");

// The days with a dot are those whose label counts activities.
const dotted = card.getByRole("button", { name: /, \d+ (aktivitet|activit)/i });
// Which days have activities depends on the content: only that the list and the dots agree.
log("days with a dot this month", await dotted.count());
const list = card.locator("section ul button");
const noneLine = card.getByText(/^(ingen aktiviteter|no activities)/i);
check(
  "today: a list, or the line that says there's none",
  (await list.count()) > 0 !== (await noneLine.count()) > 0,
);

// The first month with a dot, from this one on: only start days have one.
for (let turns = 0; turns < 24 && (await dotted.count()) === 0; turns++)
  await card.getByRole("button", { name: /^(næste måned|next month)$/i }).click();
check("a month with a dot within two years", (await dotted.count()) > 0);
// Its first dotted day: its list has as many as its label says.
const day = dotted.first();
const label = (await day.getAttribute("aria-label")) ?? "";
await day.click();
const listed = await list.count();
check("the day's list matches its label", listed > 0 && label.includes(`, ${listed} `), {
  label,
  listed,
});
await shot("2-day-with-activities");

// Tap the first activity: the calendar closes, and that activity opens on the map.
const title = (await list.first().locator("span").first().textContent()) ?? "";
await list.first().click();
await card.waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
check("calendar closed", !(await card.isVisible()));
const state = await page.evaluate(() => {
  const s = window.__store.getState();
  return { expanded: s.expandedLocationIds, selected: s.selectedActivityId };
});
check(
  "on the map: its place open and the activity picked",
  state.expanded.length === 1 && state.selected !== null,
  state,
);
await shot("3-on-map", 4000);
check("its panel shows it", await page.getByRole("heading", { name: title }).isVisible(), title);

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
