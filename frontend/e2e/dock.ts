// The two docks (ui/Dock.tsx) and what their switches do: folded into their icons
// (ui/DockButton.tsx) at start, centred on the left and right edges, opening in the
// icon's place, what people drew on the left and the sky and nature on the right, both open at once
// with switches in both working, a touch outside both (the map, another button)
// closing both and bringing the icons back, a panel opening on a dock's side covering
// it and closing it, the defaults, the icon under a mouse magnified towards the middle
// of the screen (in the same colours) with its neighbours a little less, its name
// beside it, a finger sliding along the dock moving the bulge and switching only the
// icon it's lifted from, a plain tap, the pins switched off collapsing an expanded
// location, the borders, coastlines, names and stars hidden, the switches kept over a
// reload and out of the settings panel, and no sky switches or spin button on the flat
// map. Then the idle spin (lib/camera/idleSpin.ts) and its button in the zoom pill: turning west
// after the idle time, stopping at a touch, its button then offering to turn it and doing
// so at one tap, not at all when locked, at once when switched back on, and on through
// taps on the docks' switches and their icons. Last, a dock staying open while a
// finger is held on it or a mouse rests on it, and closing on its own when left alone.
// Saves a screenshot of each.
import type { Locator } from "playwright-core";

import type { DockSide } from "../src/types/settings.ts";
import {
  boxOf,
  collectErrors,
  forgetSaved,
  launch,
  locationWith,
  log,
  openMap,
  outDir,
  waitForSwitch,
  type TouchType,
} from "./common.ts";

const OUT = outDir("dock");
// The real GPU: under software GL the map draws about one frame a second, and the
// dock's springs and the spin step with the frames.
const browser = await launch({ gpu: true });
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000, { spin: true });
// Starts from the defaults in Danish, whatever an earlier run saved.
await forgetSaved(page, ["settings", "language"]);
await openMap(page, 4000, { spin: true });
// The news drawer opens by default and pushes the left dock out; shut it to start from the corner.
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
await page.waitForTimeout(700);

async function shot(name: string, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const right = page.locator("#dock-right");
const left = page.locator("#dock-left");
const skyButton = page.getByRole("button", { name: /^(himmel og natur|sky and nature)$/i });
const mapButton = page.getByRole("button", { name: /^(kortet|the map)$/i });
const docksOpen = () => page.evaluate(() => window.__store.getState().docksOpen);
const isOpen = async (side: DockSide) => (await docksOpen())[side];
// Closes them without a touch, which would count as using the screen.
const closeQuietly = async () => {
  await page.evaluate(() => window.__store.getState().closeDocks());
  await skyButton.waitFor();
  await page.waitForTimeout(300);
};
const openDock = async (side: DockSide) => {
  // The store, not the dock: a dock that was just closed is still folding away.
  if (await isOpen(side)) return;
  await (side === "right" ? skyButton : mapButton).tap();
  await (side === "right" ? right : left).waitFor();
  await page.waitForTimeout(300);
};
const switches = right.getByRole("switch");
const sw = (name: RegExp) => page.getByRole("switch", { name });
const spin = sw(/^(drej langsomt|turn slowly)/i);
const lines = sw(/^vis længde- og breddegrader$/i);
const pins = sw(/^vis aktivitetsnåle$/i);
const borders = sw(/^vis grænser$/i);
const coastlines = sw(/^vis kystlinjer$/i);
const labels = sw(/^vis landenavne$/i);
const stars = sw(/^vis stjerner$/i);
const clouds = sw(/^vis skyer$/i);
const climate = sw(/^vis klimazoner$/i);
const checked = async () =>
  Object.fromEntries(
    await Promise.all(
      (await page.locator("[data-dock-key]").all()).map(async (s) => [
        await s.getAttribute("data-dock-key"),
        await s.getAttribute("aria-checked"),
      ]),
    ),
  );
const sizes = async () =>
  Promise.all((await switches.all()).map(async (s) => Math.round((await boxOf(s)).width)));
// How far each right-dock tile's right edge is from the screen's: the same for all while magnified.
const rightGaps = async () =>
  Promise.all(
    (await switches.all()).map(async (s) => {
      const box = await boxOf(s);
      return Math.round(1920 - box.x - box.width);
    }),
  );
const colours = () =>
  switches.evaluateAll((buttons) =>
    buttons
      .map((b) => {
        const { backgroundColor, borderColor, color } = getComputedStyle(b);
        return [backgroundColor, borderColor, color, b.childElementCount].join(" ");
      })
      .join("|"),
  );
const centerOf = async (locator: Locator) => {
  const box = await boxOf(locator);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const rounded = (box: Record<string, number>) =>
  Object.fromEntries(Object.entries(box).map(([k, v]) => [k, Math.round(v)]));
// The action names beside the icons that are showing, and where.
const shownName = () =>
  page
    .locator("[data-dock] span[aria-hidden]")
    .evaluateAll((spans) =>
      spans
        .filter((s) => s.textContent && getComputedStyle(s).opacity === "1")
        .map((s) => s.textContent),
    );

log("closed at start", await docksOpen());
log("sky icon, centred on the right edge", rounded(await boxOf(skyButton)));
log("map icon, centred on the left edge", rounded(await boxOf(mapButton)));
await shot("0-closed");
await skyButton.tap();
await right.waitFor();
await page.waitForTimeout(300);
log("opened by its icon", await docksOpen());
log("the icon gives way to the dock", !(await skyButton.count()));
log("right dock, centred on the right edge", rounded(await boxOf(right)));

log("right switches", await switches.count());
log("defaults", await checked());
log("sizes at rest", await sizes());
const colorsAtRest = await colours();
log("colours at rest", [...new Set(colorsAtRest.split("|"))]);
await shot("1-rest");

// The other dock opens beside it, and a switch in one leaves the other open.
await mapButton.tap();
await left.waitFor();
await page.waitForTimeout(300);
log("both open", await docksOpen());
log("left dock, centred on the left edge", rounded(await boxOf(left)));
log("left switches", await left.getByRole("switch").count());
await lines.tap();
await clouds.tap();
log("a switch in each, both still open", await docksOpen());
log("lines on, clouds off", {
  lines: await lines.getAttribute("aria-checked"),
  clouds: await clouds.getAttribute("aria-checked"),
});
await shot("1b-both-open", 1200);
await lines.tap();
await clouds.tap();

// A touch outside both closes both.
await page.touchscreen.tap(960, 300);
await page.waitForTimeout(400);
log("a tap on the map closes both", await docksOpen());

// A panel on a dock's side covers it and closes it; the other dock stays open.
await openDock("right");
await openDock("left");
await page.evaluate(() => window.__store.getState().setPanelOpen("settings", true));
log("settings panel closes the right dock only", await docksOpen());
await page.evaluate(() => {
  window.__store.getState().setPanelOpen("settings", false);
  window.__store.getState().setDockOpen("right", true);
  window.__store.getState().setPanelOpen("news", true);
});
log("news panel closes the left dock only", await docksOpen());
await page.waitForTimeout(700);
const leftIconAt = await centerOf(mapButton);
log("the left icon moves out beside the news drawer", leftIconAt.x > 400);
log(
  "and stays in reach",
  await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-dock]") !== null,
    leftIconAt,
  ),
);
await shot("1c-left-icon-beside-news", 0);
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
await closeQuietly();
await openDock("right");

// Mouse: hover the middle of the climate zones icon. The tiles grow to the left, from the edge.
const climateAt = await centerOf(climate);
log("gaps to the edge at rest", await rightGaps());
await page.mouse.move(climateAt.x, climateAt.y);
await page.waitForTimeout(600);
log("sizes, mouse over climate zones", await sizes());
log("gaps to the edge, magnified", await rightGaps());
log("magnifying keeps the colours", (await colours()) === colorsAtRest);
log("name shown", await shownName());
const climateName = await climate.evaluate((b) => {
  if (!b.previousElementSibling) throw new Error("No name beside the climate zones switch");
  const name = b.previousElementSibling.getBoundingClientRect();
  return {
    nameRight: Math.round(name.right),
    tileLeft: Math.round(b.getBoundingClientRect().left),
  };
});
log("name left of the tile", climateName);
await shot("2-hover-climate-zones", 0);
await page.mouse.move(960, climateAt.y);
await page.waitForTimeout(600);
log("sizes after the mouse leaves", await sizes());

// Touch: press on the climate zones icon, slide down to the stars, lift. Only the stars switch.
const cdp = await page.context().newCDPSession(page);
const touch = (type: TouchType, points: { x: number; y: number }[]) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(({ x, y }) => ({ x, y })),
  });
const from = await centerOf(climate);
const to = await centerOf(stars);
await touch("touchStart", [from]);
await page.waitForTimeout(400);
log("sizes, finger on climate zones", await sizes());
for (let i = 1; i <= 10; i++) {
  await touch("touchMove", [{ x: from.x, y: from.y + ((to.y - from.y) * i) / 10 }]);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(400);
log("sizes, finger slid to stars", await sizes());
log("name shown", await shownName());
await shot("3-finger-on-stars", 0);
await touch("touchEnd", []);
await page.waitForTimeout(400);
log("after lifting on stars", await checked());
log("sizes after lifting", await sizes());

// Sliding off the dock towards the middle before lifting switches nothing.
await touch("touchStart", [to]);
await touch("touchMove", [{ x: 960, y: to.y }]);
await touch("touchEnd", []);
await page.waitForTimeout(300);
log("slid off: stars still off", await stars.getAttribute("aria-checked"));
await stars.tap();
log("tap: stars on again", await stars.getAttribute("aria-checked"));

await openDock("left");
await lines.tap();
log("lines on", await lines.getAttribute("aria-checked"));
await shot("4-lines-on", 1500);

await borders.tap();
await coastlines.tap();
await labels.tap();
await stars.tap();
log("borders, coastlines, names, stars off", await checked());
await shot("5-no-borders-coastlines-names-stars", 1500);
await borders.tap();
await coastlines.tap();
await labels.tap();
await stars.tap();

// An activity panel opens in the right column, over the dock.
// Only a place with one activity opens its activity panel by itself. A tap on its pin
// would also close the right dock; leaving that out keeps the dock there to be covered.
const { id } = await locationWith(page, 1);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await page.waitForTimeout(800);
const rightAt = await centerOf(right);
log(
  "an activity panel covers the right dock",
  await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-dock]") === null,
    rightAt,
  ),
);
await shot("5b-activity-panel-over-dock", 0);
// Several locations at once (a cluster that can't be split) show chips, not an activity panel.
await page.evaluate(() =>
  window.__store.getState().expandLocations(window.__locations.slice(0, 4).map((l) => l.id)),
);
await page.waitForTimeout(400);
await pins.tap();
// Once the pins have faded out (lib/map/fade.ts).
await page.waitForTimeout(400);
log("pins off collapses", await page.evaluate(() => window.__store.getState().expandedLocationIds));
await shot("6-no-pins", 1500);
await pins.tap();

// Idle spin: pretend the screen was left alone 40 s ago.
const lng = () => page.evaluate(() => window.__store.getState().center.lng);
const leaveAlone = () =>
  page.evaluate(() => {
    window.__store.setState({
      lastTouchAt: performance.now() - 40_000,
      sceneTouchAt: performance.now() - 40_000,
    });
  });
await page.mouse.move(960, 300);
await leaveAlone();
const before = await lng();
await page.waitForTimeout(3000);
const after = await lng();
log("spins west", { before, after, west: after < before });
await shot("7-spinning", 0);
// The tap that folds the docks away doesn't stop it: the next one does.
await openDock("left");
await page.touchscreen.tap(960, 300);
log("a tap on the map closes both", await docksOpen());
const closedAt = await lng();
await page.waitForTimeout(1000);
log("and leaves it spinning", { closedAt, after: await lng(), west: (await lng()) < closedAt });
await skyButton.waitFor();
log("and the icons are back", {
  sky: await skyButton.isVisible(),
  map: await mapButton.isVisible(),
});
await page.touchscreen.tap(960, 300);
const stopped = await lng();
await page.waitForTimeout(1000);
log("the next tap stops it", (await lng()) === stopped);
// A drag that closes them moves the map, so it does stop it.
await openDock("right");
await leaveAlone();
await page.waitForTimeout(1000);
const dragFrom = { x: 760, y: 500 };
await touch("touchStart", [dragFrom]);
for (let i = 1; i <= 8; i++) {
  await touch("touchMove", [{ x: dragFrom.x + i * 20, y: dragFrom.y }]);
  await page.waitForTimeout(30);
}
await touch("touchEnd", []);
await page.waitForTimeout(1500);
const dragged = await lng();
await page.waitForTimeout(1000);
log("a drag that closes them stops it", {
  docksOpen: await docksOpen(),
  stopped: (await lng()) === dragged,
});

// A tap on another button closes both too, and still does what the button does.
await openDock("right");
await openDock("left");
const creditsButton = page.getByRole("button", { name: /^(kreditering|credits)$/i });
await creditsButton.tap();
log("another button closes both", {
  docksOpen: await docksOpen(),
  creditsOpen: await page.evaluate(() => window.__store.getState().creditsOpen),
});
await creditsButton.tap();

// The spin button, at the end of the zoom pill.
const pill = await boxOf(page.locator("[data-spin]").locator(".."));
const spinBox = await boxOf(spin);
log(
  "spin button at the pill's right end",
  Math.round(pill.x + pill.width - spinBox.x - spinBox.width),
);
// It follows the globe, not the setting: after a touch on the map, in the wait before
// the spin comes back, it offers to turn the Earth, and one tap does.
await page.touchscreen.tap(960, 300);
await page.waitForTimeout(500);
const paused = await lng();
log("paused by a touch: offers to turn", {
  checked: await spin.getAttribute("aria-checked"),
  name: await page.locator("[data-spin-name]").textContent(),
});
await spin.tap();
await page.waitForTimeout(1500);
log("one tap turns it at once", {
  checked: await spin.getAttribute("aria-checked"),
  turned: (await lng()) < paused,
});
await spin.tap();
log("locked", await spin.getAttribute("aria-checked"));
await leaveAlone();
const locked = await lng();
await page.waitForTimeout(2000);
log("doesn't spin when locked", (await lng()) === locked);

// Switching it back on starts it at once, without the wait.
await spin.tap();
const unlocked = await lng();
await page.waitForTimeout(2000);
log("spins at once when switched on", { unlocked, after: await lng() });
// The docks' icons and switches don't stop it.
await openDock("right");
await clouds.tap();
await clouds.tap();
const otherSwitch = await lng();
await page.waitForTimeout(1000);
log("the docks' switches don't stop it", { otherSwitch, after: await lng() });
await closeQuietly();
await skyButton.tap();
await right.waitFor();
const reopened = await lng();
await page.waitForTimeout(1000);
log("nor does the sky icon", { reopened, after: await lng() });
// The first tap only folds the dock away; the next brings the wait back.
await page.touchscreen.tap(960, 300);
const closedAgain = await lng();
await page.waitForTimeout(1000);
log("the closing tap leaves it spinning", (await lng()) < closedAgain);
await page.touchscreen.tap(960, 300);
const touchedAgain = await lng();
await page.waitForTimeout(2000);
log("a touch brings the wait back", (await lng()) === touchedAgain);
// Off for the rest: a tap to start it in the wait, another to stop it.
await spin.tap();
await page.waitForTimeout(500);
await spin.tap();

await openMap(page, 4000, { spin: true });
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
log("closed after a reload", await docksOpen());
await openDock("left");
await openDock("right");
log("kept over a reload", await checked());
await page.getByRole("button", { name: /^(indstillinger|settings)$/i }).click();
const panel = page.locator("#settings-panel");
log(
  "panel switches",
  await panel
    .getByRole("switch")
    .evaluateAll((s) => s.map((e) => e.getAttribute("aria-label") ?? e.textContent)),
);
await panel.getByRole("button", { name: /^(nulstil til standard|reset to defaults)$/i }).click();
await page.getByRole("button", { name: /^(indstillinger|settings)$/i }).click();
await openDock("left");
await openDock("right");
log("defaults after reset", await checked());

await page.getByRole("button", { name: /english/i }).click();
await openDock("right");
await page.mouse.move(climateAt.x, climateAt.y);
await page.waitForTimeout(600);
log("name in English", await shownName());
await spin.hover();
await page.waitForTimeout(300);
log(
  "spin button's name in English",
  await page
    .locator("[data-spin-name]")
    .evaluate((e) => [e.textContent, getComputedStyle(e).opacity]),
);
await page.mouse.move(960, 300);
await shot("8-english", 0);

// On the flat map, no stars, sun or moon, and no spin button: it has nothing to turn there.
await page.evaluate(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await openDock("right");
log(
  "switches in 2D",
  await switches.evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
);
await openDock("left");
log(
  "left switches in 2D",
  await left
    .getByRole("switch")
    .evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
);
log("no spin button in 2D", (await spin.count()) === 0);
await shot("9-flat", 600);
await page.evaluate(() => window.__store.getState().setView("globe"));
await waitForSwitch(page);
log("back on the globe", { right: await switches.count(), spin: await spin.count() });

// Never on its own while a finger is held on it or a mouse rests over it. The finger
// rests in the dock's outer padding, so lifting it switches nothing.
const pretendQuiet = () =>
  page.evaluate(() => {
    window.__store.setState({
      lastTouchAt: performance.now() - 40_000,
      sceneTouchAt: performance.now() - 40_000,
    });
  });
await openDock("right");
const barBox = await boxOf(right);
const padding = { x: barBox.x + barBox.width - 3, y: barBox.y + barBox.height / 2 };
await touch("touchStart", [padding]);
await pretendQuiet();
await page.waitForTimeout(32_000);
log("held finger keeps it open past 30 s", await isOpen("right"));
await touch("touchEnd", []);
// By key: the page is in English by now.
await openDock("left");
const pinsBox = await boxOf(left.locator('[data-dock-key="pins"]'));
await page.mouse.move(pinsBox.x + pinsBox.width / 2, pinsBox.y + pinsBox.height / 2);
await pretendQuiet();
await page.waitForTimeout(32_000);
log("resting mouse keeps them open past 30 s", await docksOpen());

// Left alone (no touch on the screen or the docks), they close on their own after 30 s.
// Closed and opened again first, so the 30 s count from now.
await page.mouse.move(960, 300);
await closeQuietly();
await openDock("right");
await openDock("left");
await page.evaluate(() => {
  window.__store.setState({
    lastTouchAt: performance.now() - 40_000,
    sceneTouchAt: performance.now() - 40_000,
  });
});
await page.waitForTimeout(29_000);
log("still open just before 30 s", await docksOpen());
await page.waitForTimeout(3_000);
log("closed on their own after 30 s", await docksOpen());
await shot("10-closed-on-their-own");

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
