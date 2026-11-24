// The dock (ui/Dock.tsx) and what its switches do: folded into its layers icon
// (ui/DockButton.tsx) at start, opening in the icon's place, a touch outside it (the
// map, another button) closing it and bringing the icon back, the defaults, the icon under a mouse magnified with its neighbours a little less, a
// finger sliding along it moving the bulge and switching only the icon it's lifted
// from, a plain tap, the pins switched off collapsing an expanded location, the
// borders, coastlines, names and stars hidden, the switches kept over a reload and out of
// the settings panel, no stars or spin switch on the flat map, and the idle spin (lib/idleSpin.ts): turning west after the
// idle time, stopping at a touch, not at all when locked, at once when switched
// back on, and on through taps on the dock's other switches and its icon. Last, the
// dock staying open while a finger is held on it or a mouse rests on it, and closing
// on its own when left alone. Saves a screenshot of each.
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.mjs";

const OUT = outDir("dock");
// The real GPU: under software GL the map draws about one frame a second, and the
// dock's springs and the spin step with the frames.
const browser = await launch({ gpu: true });
const page = await (
  await browser.newContext({ viewport: { width: 1920, height: 1080 }, hasTouch: true })
).newPage();
const errors = collectErrors(page);
await openMap(page, 4000);
// Starts from the defaults in Danish, whatever an earlier run saved.
await page.evaluate(() => {
  localStorage.removeItem("erasmus-map-settings");
  localStorage.removeItem("erasmus-map-language");
});
await openMap(page, 4000);

async function shot(name, settleMs = 800) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

const dock = page.getByRole("toolbar");
const layersButton = page.getByRole("button", { name: /^(kortets visning|map display)$/i });
const isOpen = () => page.evaluate(() => window.__store.getState().dockOpen);
// Closes it without a touch, which would count as using the screen.
const closeQuietly = async () => {
  await page.evaluate(() => window.__store.getState().setDockOpen(false));
  await layersButton.waitFor();
  await page.waitForTimeout(300);
};
const openDock = async () => {
  // The store, not the dock: a dock that was just closed is still folding away.
  if (await isOpen()) return;
  await layersButton.tap();
  await dock.waitFor();
  await page.waitForTimeout(300);
};
const switches = dock.getByRole("switch");
const sw = (name) => dock.getByRole("switch", { name });
const spin = sw(/^drej langsomt/i);
const lines = sw(/^vis længde- og breddegrader$/i);
const pins = sw(/^vis nåle$/i);
const borders = sw(/^vis grænser$/i);
const coastlines = sw(/^vis kystlinjer$/i);
const labels = sw(/^vis navne$/i);
const stars = sw(/^vis stjerner$/i);
const checked = async () =>
  Object.fromEntries(
    await Promise.all(
      (await switches.all()).map(async (s) => [
        await s.getAttribute("data-dock-key"),
        await s.getAttribute("aria-checked"),
      ]),
    ),
  );
const widths = async () =>
  Promise.all((await switches.all()).map(async (s) => Math.round((await s.boundingBox()).width)));
const centreOf = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
// The action names above the icons that are showing.
const shownName = () =>
  dock
    .locator("span[aria-hidden]")
    .evaluateAll((spans) =>
      spans
        .filter((s) => s.textContent && getComputedStyle(s).opacity === "1")
        .map((s) => s.textContent),
    );

log("closed at start", !(await dock.isVisible()));
await shot("0-closed");
await layersButton.tap();
await dock.waitFor();
await page.waitForTimeout(300);
log("opened by its icon", await dock.isVisible());
log("the icon gives way to the dock", !(await layersButton.count()));

log("switches", await switches.count());
log("defaults", await checked());
log("widths at rest", await widths());
await shot("1-rest");

// Mouse: hover the middle of the pins icon.
const pinsAt = await centreOf(pins);
await page.mouse.move(pinsAt.x, pinsAt.y);
await page.waitForTimeout(600);
log("widths, mouse over pins", await widths());
log("name shown", await shownName());
await shot("2-hover-pins", 0);
await page.mouse.move(pinsAt.x, 500);
await page.waitForTimeout(600);
log("widths after the mouse leaves", await widths());

// Touch: press on the spin icon, slide to the names, lift. Only the names switch.
const cdp = await page.context().newCDPSession(page);
const touch = (type, points) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map(({ x, y }) => ({ x, y })),
  });
const from = await centreOf(spin);
const to = await centreOf(labels);
await touch("touchStart", [from]);
await page.waitForTimeout(400);
log("widths, finger on spin", await widths());
for (let i = 1; i <= 10; i++) {
  await touch("touchMove", [{ x: from.x + ((to.x - from.x) * i) / 10, y: from.y }]);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(400);
log("widths, finger slid to names", await widths());
log("name shown", await shownName());
await shot("3-finger-on-names", 0);
await touch("touchEnd", []);
await page.waitForTimeout(400);
log("after lifting on names", await checked());
log("widths after lifting", await widths());

// Sliding off the dock before lifting switches nothing.
await touch("touchStart", [to]);
await touch("touchMove", [{ x: to.x, y: 500 }]);
await touch("touchEnd", []);
await page.waitForTimeout(300);
log("slid off: names still off", await labels.getAttribute("aria-checked"));
await labels.tap();
log("tap: names on again", await labels.getAttribute("aria-checked"));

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

const id = await page.evaluate(() => window.__locations[0]._id);
await page.evaluate((id) => window.__store.getState().expandLocation(id), id);
await pins.tap();
log("pins off collapses", await page.evaluate(() => window.__store.getState().expandedLocationIds));
await shot("6-no-pins", 1500);
await pins.tap();

// Idle spin: pretend the screen was left alone 40 s ago.
const lng = () => page.evaluate(() => window.__store.getState().center.lng);
const leaveAlone = () =>
  page.evaluate(() => {
    window.__store.setState({ lastTouchAt: performance.now() - 40_000 });
  });
await page.mouse.move(960, 300);
await leaveAlone();
const before = await lng();
await page.waitForTimeout(3000);
const after = await lng();
log("spins west", { before, after, west: after < before });
await shot("7-spinning", 0);
await page.touchscreen.tap(960, 300);
const stopped = await lng();
await page.waitForTimeout(1000);
log("stops at a touch", (await lng()) === stopped);
log("a tap on the map closes the dock", !(await isOpen()));
await layersButton.waitFor();
log("and the icon is back", await layersButton.isVisible());

// A tap on another button closes it too, and still does what the button does.
await openDock();
const creditsButton = page.getByRole("button", { name: /^(kreditering|credits)$/i });
await creditsButton.tap();
log("another button closes it", {
  dockOpen: await isOpen(),
  creditsOpen: await page.evaluate(() => window.__store.getState().creditsOpen),
});
await creditsButton.tap();

await openDock();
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
// The other switches don't stop it.
await lines.tap();
await lines.tap();
const otherSwitch = await lng();
await page.waitForTimeout(1000);
log("other switches don't stop it", { otherSwitch, after: await lng() });
await closeQuietly();
await layersButton.tap();
await dock.waitFor();
const reopened = await lng();
await page.waitForTimeout(1000);
log("nor does the layers icon", { reopened, after: await lng() });
await page.touchscreen.tap(960, 300);
const touchedAgain = await lng();
await page.waitForTimeout(2000);
log("a touch brings the wait back", (await lng()) === touchedAgain);
await openDock();
await spin.tap();

await openMap(page, 4000);
log("closed after a reload", !(await dock.isVisible()));
await openDock();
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
await openDock();
log("defaults after reset", await checked());

await page.getByRole("button", { name: /english/i }).click();
await openDock();
await page.mouse.move(pinsAt.x, pinsAt.y);
await page.waitForTimeout(600);
log("name in English", await shownName());
await shot("8-english", 0);

// On the flat map, no stars or spin: they have nothing to act on there.
await page.evaluate(() => window.__store.getState().setView("flat"));
await waitForSwitch(page);
await openDock();
log(
  "switches in 2D",
  await switches.evaluateAll((all) => all.map((s) => s.getAttribute("data-dock-key"))),
);
await shot("9-flat", 600);
await page.evaluate(() => window.__store.getState().setView("globe"));
await waitForSwitch(page);
log("back on the globe", await switches.count());

// Never on its own while a finger is held on it or a mouse rests over it. The finger
// rests in the dock's bottom padding, so lifting it switches nothing.
const pretendQuiet = () =>
  page.evaluate(() => {
    window.__store.setState({ lastTouchAt: performance.now() - 40_000 });
  });
const barBox = await dock.boundingBox();
const padding = { x: barBox.x + barBox.width / 2, y: barBox.y + barBox.height - 3 };
await touch("touchStart", [padding]);
await pretendQuiet();
await page.waitForTimeout(32_000);
log("held finger keeps it open past 30 s", await isOpen());
await touch("touchEnd", []);
// By key: the page is in English by now.
const spinBox = await dock.locator('[data-dock-key="idleSpin"]').boundingBox();
await page.mouse.move(spinBox.x + spinBox.width / 2, spinBox.y + spinBox.height / 2);
await pretendQuiet();
await page.waitForTimeout(32_000);
log("resting mouse keeps it open past 30 s", await isOpen());

// Left alone (no touch on the screen or the dock), it closes on its own after 30 s.
// Closed and opened again first, so the 30 s count from now.
await page.mouse.move(960, 300);
await closeQuietly();
await openDock();
await page.evaluate(() => {
  window.__store.setState({ lastTouchAt: performance.now() - 40_000 });
});
await page.waitForTimeout(29_000);
log("still open just before 30 s", await dock.isVisible());
await page.waitForTimeout(3_000);
log("closed on its own after 30 s", !(await isOpen()));
await shot("10-closed-on-its-own");

log("console errors", errors);
console.log(`Screenshots in ${OUT}`);
await browser.close();
