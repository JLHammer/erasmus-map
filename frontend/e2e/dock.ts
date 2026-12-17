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
  check,
  checkNoErrors,
  checkThat,
  collectErrors,
  finish,
  forgetSaved,
  launch,
  locationWith,
  log,
  openMap,
  outDir,
  placement,
  waitForSwitch,
  type TouchType,
} from "./common.ts";

const OUT = outDir("dock");
const browser = await launch();
const VIEWPORT = { width: 1920, height: 1080 };
const page = await (await browser.newContext({ viewport: VIEWPORT, hasTouch: true })).newPage();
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
const { SCREEN_MARGIN_PX, DOCK_ICON_EDGE_PX, ROUND_BUTTON_SIZE_PX } = await placement(page);
/** Where an element sits: its gaps to the screen's sides, the height of its middle, and its size. */
const edges = async (locator: Locator) => {
  const { x, y, width, height } = await boxOf(locator);
  return rounded({
    left: x,
    right: VIEWPORT.width - x - width,
    middle: y + height / 2,
    width,
    height,
  });
};
/** What its mirror image on the other side would be, as edges gives it. */
const mirrored = ({ left, right, ...rest }: Record<string, number>) => ({
  ...rest,
  left: right,
  right: left,
});
// The action names beside the icons that are showing, and where.
const shownName = () =>
  page
    .locator("[data-dock] span[aria-hidden]")
    .evaluateAll((spans) =>
      spans
        .filter((s) => s.textContent && getComputedStyle(s).opacity === "1")
        .map((s) => s.textContent),
    );

checkThat("closed at start", await docksOpen(), { left: false, right: false });
const skyIcon = await edges(skyButton);
check(
  "sky icon: finger-sized, halfway down the right edge, nearer to it than the margin",
  skyIcon.width === ROUND_BUTTON_SIZE_PX &&
    skyIcon.height === ROUND_BUTTON_SIZE_PX &&
    skyIcon.middle === VIEWPORT.height / 2 &&
    skyIcon.right === DOCK_ICON_EDGE_PX,
  skyIcon,
);
checkThat("map icon: the sky icon's mirror image", await edges(mapButton), mirrored(skyIcon));
await shot("0-closed");
await skyButton.tap();
await right.waitFor();
await page.waitForTimeout(300);
checkThat("opened by its icon", await docksOpen(), { left: false, right: true });
checkThat("the icon gives way to the dock", !(await skyButton.count()), true);
const rightDock = await edges(right);
checkThat(
  "right dock: halfway down the right edge, at the margin",
  { right: rightDock.right, middle: rightDock.middle },
  { right: SCREEN_MARGIN_PX, middle: VIEWPORT.height / 2 },
);

checkThat("right switches", await switches.count(), 6);
checkThat("defaults", await checked(), {
  clouds: "true",
  sun: "true",
  moon: "true",
  stars: "true",
  heatmap: "false",
  sunTime: "false",
});
checkThat("sizes at rest", await sizes(), [48, 48, 48, 48, 48, 48]);
const colorsAtRest = await colours();
checkThat(
  "colours at rest",
  [...new Set(colorsAtRest.split("|"))],
  [
    "rgb(12, 17, 30) rgba(255, 255, 255, 0.25) rgb(255, 255, 255) 1",
    "rgb(36, 41, 53) rgba(255, 255, 255, 0.25) rgba(255, 255, 255, 0.7) 1",
  ],
);
await shot("1-rest");

// The other dock opens beside it, and a switch in one leaves the other open.
await mapButton.tap();
await left.waitFor();
await page.waitForTimeout(300);
checkThat("both open", await docksOpen(), { left: true, right: true });
checkThat("left dock: the right one's mirror image", await edges(left), mirrored(rightDock));
checkThat("left switches", await left.getByRole("switch").count(), 6);
await lines.tap();
await clouds.tap();
checkThat("a switch in each, both still open", await docksOpen(), { left: true, right: true });
checkThat(
  "lines on, clouds off",
  {
    lines: await lines.getAttribute("aria-checked"),
    clouds: await clouds.getAttribute("aria-checked"),
  },
  { lines: "true", clouds: "false" },
);
await shot("1b-both-open", 1200);
await lines.tap();
await clouds.tap();

// A touch outside both closes both.
await page.touchscreen.tap(960, 300);
await page.waitForTimeout(400);
checkThat("a tap on the map closes both", await docksOpen(), { left: false, right: false });

// A panel on a dock's side covers it and closes it; the other dock stays open.
await openDock("right");
await openDock("left");
await page.evaluate(() => window.__store.getState().setPanelOpen("settings", true));
checkThat("settings panel closes the right dock only", await docksOpen(), {
  left: true,
  right: false,
});
await page.evaluate(() => {
  window.__store.getState().setPanelOpen("settings", false);
  window.__store.getState().setDockOpen("right", true);
  window.__store.getState().setPanelOpen("news", true);
});
checkThat("news panel closes the left dock only", await docksOpen(), { left: false, right: true });
await page.waitForTimeout(700);
const leftIconAt = await centerOf(mapButton);
checkThat("the left icon moves out beside the news drawer", leftIconAt.x > 400, true);
checkThat(
  "and stays in reach",
  await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-dock]") !== null,
    leftIconAt,
  ),
  true,
);
await shot("1c-left-icon-beside-news", 0);
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
await closeQuietly();
await openDock("right");

// Mouse: hover the middle of the climate zones icon. The tiles grow to the left, from the edge.
const climateAt = await centerOf(climate);
checkThat("gaps to the edge at rest", await rightGaps(), [25, 25, 25, 25, 25, 25]);
await page.mouse.move(climateAt.x, climateAt.y);
await page.waitForTimeout(600);
checkThat("sizes, mouse over climate zones", await sizes(), [48, 48, 48, 65, 82, 65]);
checkThat("gaps to the edge, magnified", await rightGaps(), [25, 25, 25, 25, 25, 25]);
checkThat("magnifying keeps the colours", (await colours()) === colorsAtRest, true);
checkThat("name shown", await shownName(), ["Vis klimazoner"]);
const climateName = await climate.evaluate((b) => {
  if (!b.previousElementSibling) throw new Error("No name beside the climate zones switch");
  const name = b.previousElementSibling.getBoundingClientRect();
  const tile = b.getBoundingClientRect();
  return {
    gap: Math.round(tile.left - name.right),
    middles: [name, tile].map((box) => Math.round(box.top + box.height / 2)),
  };
});
check(
  "name just left of the tile, level with it",
  climateName.gap > 0 &&
    climateName.gap <= SCREEN_MARGIN_PX &&
    climateName.middles[0] === climateName.middles[1],
  climateName,
);
await shot("2-hover-climate-zones", 0);
await page.mouse.move(960, climateAt.y);
await page.waitForTimeout(600);
checkThat("sizes after the mouse leaves", await sizes(), [48, 48, 48, 48, 48, 48]);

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
checkThat("sizes, finger on climate zones", await sizes(), [48, 48, 48, 65, 82, 65]);
for (let i = 1; i <= 10; i++) {
  await touch("touchMove", [{ x: from.x, y: from.y + ((to.y - from.y) * i) / 10 }]);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(400);
checkThat("sizes, finger slid to stars", await sizes(), [48, 48, 65, 82, 65, 48]);
checkThat("name shown, finger on stars", await shownName(), ["Skjul stjerner"]);
await shot("3-finger-on-stars", 0);
await touch("touchEnd", []);
await page.waitForTimeout(400);
checkThat("after lifting on stars", await checked(), {
  clouds: "true",
  sun: "true",
  moon: "true",
  stars: "false",
  heatmap: "false",
  sunTime: "false",
});
checkThat("sizes after lifting", await sizes(), [48, 48, 48, 48, 48, 48]);

// Sliding off the dock towards the middle before lifting switches nothing.
await touch("touchStart", [to]);
await touch("touchMove", [{ x: 960, y: to.y }]);
await touch("touchEnd", []);
await page.waitForTimeout(300);
checkThat("slid off: stars still off", await stars.getAttribute("aria-checked"), "false");
await stars.tap();
checkThat("tap: stars on again", await stars.getAttribute("aria-checked"), "true");

await openDock("left");
await lines.tap();
checkThat("lines on", await lines.getAttribute("aria-checked"), "true");
await shot("4-lines-on", 1500);

await borders.tap();
await coastlines.tap();
await labels.tap();
await stars.tap();
checkThat("borders, coastlines, names, stars off", await checked(), {
  pins: "true",
  labels: "false",
  borders: "false",
  coastlines: "false",
  graticule: "true",
  scaleBar: "false",
  clouds: "true",
  sun: "true",
  moon: "true",
  stars: "false",
  heatmap: "false",
  sunTime: "false",
});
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
checkThat(
  "an activity panel covers the right dock",
  await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest("[data-dock]") === null,
    rightAt,
  ),
  true,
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
checkThat(
  "pins off collapses",
  await page.evaluate(() => window.__store.getState().expandedLocationIds),
  [],
);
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
check("spins west", after < before, { before, after });
await shot("7-spinning", 0);
// The tap that folds the docks away doesn't stop it: the next one does.
await openDock("left");
await page.touchscreen.tap(960, 300);
checkThat("a tap on the map closes both", await docksOpen(), { left: false, right: false });
const closedAt = await lng();
await page.waitForTimeout(1000);
const afterClose = await lng();
check("and leaves it spinning", afterClose < closedAt, { closedAt, after: afterClose });
await skyButton.waitFor();
checkThat(
  "and the icons are back",
  {
    sky: await skyButton.isVisible(),
    map: await mapButton.isVisible(),
  },
  { sky: true, map: true },
);
await page.touchscreen.tap(960, 300);
const stopped = await lng();
await page.waitForTimeout(1000);
checkThat("the next tap stops it", (await lng()) === stopped, true);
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
checkThat(
  "a drag that closes them stops it",
  {
    docksOpen: await docksOpen(),
    stopped: (await lng()) === dragged,
  },
  { docksOpen: { left: false, right: false }, stopped: true },
);

// A tap on another button closes both too, and still does what the button does.
await openDock("right");
await openDock("left");
const creditsButton = page.getByRole("button", { name: /^(kreditering|credits)$/i });
await creditsButton.tap();
checkThat(
  "another button closes both",
  {
    docksOpen: await docksOpen(),
    creditsOpen: await page.evaluate(() => window.__store.getState().creditsOpen),
  },
  { docksOpen: { left: false, right: false }, creditsOpen: true },
);
await creditsButton.tap();

// The spin button, at the end of the zoom pill.
const pill = await boxOf(page.locator("[data-spin]").locator(".."));
const spinBox = await boxOf(spin);
checkThat(
  "spin button at the pill's right end",
  Math.round(pill.x + pill.width - spinBox.x - spinBox.width),
  1,
);
// It follows the globe, not the setting: after a touch on the map, in the wait before
// the spin comes back, it offers to turn the Earth, and one tap does.
await page.touchscreen.tap(960, 300);
await page.waitForTimeout(500);
const paused = await lng();
checkThat(
  "paused by a touch: offers to turn",
  {
    checked: await spin.getAttribute("aria-checked"),
    name: await page.locator("[data-spin-name]").textContent(),
  },
  { checked: "false", name: "Drej jorden" },
);
await spin.tap();
await page.waitForTimeout(1500);
checkThat(
  "one tap turns it at once",
  {
    checked: await spin.getAttribute("aria-checked"),
    turned: (await lng()) < paused,
  },
  { checked: "true", turned: true },
);
await spin.tap();
checkThat("locked", await spin.getAttribute("aria-checked"), "false");
await leaveAlone();
const locked = await lng();
await page.waitForTimeout(2000);
checkThat("doesn't spin when locked", (await lng()) === locked, true);

// Switching it back on starts it at once, without the wait.
await spin.tap();
const unlocked = await lng();
await page.waitForTimeout(2000);
const afterUnlock = await lng();
check("spins at once when switched on", afterUnlock < unlocked, { unlocked, after: afterUnlock });
// The docks' icons and switches don't stop it.
await openDock("right");
await clouds.tap();
await clouds.tap();
const otherSwitch = await lng();
await page.waitForTimeout(1000);
const afterSwitch = await lng();
check("the docks' switches don't stop it", afterSwitch < otherSwitch, {
  otherSwitch,
  after: afterSwitch,
});
await closeQuietly();
await skyButton.tap();
await right.waitFor();
const reopened = await lng();
await page.waitForTimeout(1000);
const afterIcon = await lng();
check("nor does the sky icon", afterIcon < reopened, { reopened, after: afterIcon });
// The first tap only folds the dock away; the next brings the wait back.
await page.touchscreen.tap(960, 300);
const closedAgain = await lng();
await page.waitForTimeout(1000);
checkThat("the closing tap leaves it spinning", (await lng()) < closedAgain, true);
await page.touchscreen.tap(960, 300);
const touchedAgain = await lng();
await page.waitForTimeout(2000);
checkThat("a touch brings the wait back", (await lng()) === touchedAgain, true);
// Off for the rest: a tap to start it in the wait, another to stop it.
await spin.tap();
await page.waitForTimeout(500);
await spin.tap();

await openMap(page, 4000, { spin: true });
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
checkThat("closed after a reload", await docksOpen(), { left: false, right: false });
await openDock("left");
await openDock("right");
checkThat("kept over a reload", await checked(), {
  pins: "true",
  labels: "true",
  borders: "true",
  coastlines: "true",
  graticule: "true",
  scaleBar: "false",
  clouds: "true",
  sun: "true",
  moon: "true",
  stars: "true",
  heatmap: "false",
  sunTime: "false",
});
await page.getByRole("button", { name: /^(indstillinger|settings)$/i }).click();
const panel = page.locator("#settings-panel");
checkThat(
  "panel switches",
  await panel
    .getByRole("switch")
    .evaluateAll((s) => s.map((e) => e.getAttribute("aria-label") ?? e.textContent)),
  ["Fremhæv ækvator, vendekredse, polarcirkler og nulmeridian"],
);
await panel.getByRole("button", { name: /^(nulstil til standard|reset to defaults)$/i }).click();
await page.getByRole("button", { name: /^(indstillinger|settings)$/i }).click();
await openDock("left");
await openDock("right");
checkThat("defaults after reset", await checked(), {
  pins: "true",
  labels: "true",
  borders: "true",
  coastlines: "true",
  graticule: "false",
  scaleBar: "false",
  clouds: "true",
  sun: "true",
  moon: "true",
  stars: "true",
  heatmap: "false",
  sunTime: "false",
});

await page.getByRole("button", { name: /english/i }).click();
await openDock("right");
await page.mouse.move(climateAt.x, climateAt.y);
await page.waitForTimeout(600);
checkThat("name in English", await shownName(), ["Show climate zones"]);
await spin.hover();
await page.waitForTimeout(300);
checkThat(
  "spin button's name in English",
  await page
    .locator("[data-spin-name]")
    .evaluate((e) => [e.textContent, getComputedStyle(e).opacity]),
  ["Stop the turn", "0"],
);
await page.mouse.move(960, 300);
await shot("8-english", 0);

// On the flat map, no stars, sun or moon, and no spin button: it has nothing to turn there.
await page.evaluate(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await openDock("right");
checkThat(
  "switches in 2D",
  await switches.evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
  ["clouds", "heatmap", "sunTime"],
);
await openDock("left");
checkThat(
  "left switches in 2D",
  await left
    .getByRole("switch")
    .evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
  ["pins", "labels", "borders", "coastlines", "graticule", "scaleBar"],
);
checkThat("no spin button in 2D", (await spin.count()) === 0, true);
await shot("9-flat", 600);
await page.evaluate(() => window.__store.getState().setView("globe"));
await waitForSwitch(page);
checkThat(
  "back on the globe",
  { right: await switches.count(), spin: await spin.count() },
  { right: 6, spin: 1 },
);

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
checkThat("held finger keeps it open past 30 s", await isOpen("right"), true);
await touch("touchEnd", []);
// By key: the page is in English by now.
await openDock("left");
const pinsBox = await boxOf(left.locator('[data-dock-key="pins"]'));
await page.mouse.move(pinsBox.x + pinsBox.width / 2, pinsBox.y + pinsBox.height / 2);
await pretendQuiet();
await page.waitForTimeout(32_000);
checkThat("resting mouse keeps them open past 30 s", await docksOpen(), {
  left: true,
  right: true,
});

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
checkThat("still open just before 30 s", await docksOpen(), { left: true, right: true });
await page.waitForTimeout(3_000);
checkThat("closed on their own after 30 s", await docksOpen(), { left: false, right: false });
await shot("10-closed-on-their-own");

checkNoErrors(errors);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
