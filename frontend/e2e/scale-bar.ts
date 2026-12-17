// The scale bar (ui/ScaleBar.tsx, lib/map/mapScale.ts, lib/overlay/scaleBarPlace.ts): hidden by
// default, shown by its switch at the bottom of the left dock, its length against the
// camera on the globe and the flat map, at the far and near zoom limits, a tap or a drag
// on it not stopping the idle spin, and clear of the © button and the zoom pill, with
// the news drawer closed and open. Then dragged: kept on screen, on the flat map shorter
// in km further north lying flat and the same upright, its reset button, and the idle
// reset and switching it off putting it back.
// Saves a screenshot of each to compare by eye, and fails on console errors or a bad check.
import type { MapState } from "../src/hooks/store/mapStore.ts";
import { collectErrors, launch, log, openMap, outDir, waitForSwitch } from "./common.ts";

const OUT = outDir("scale-bar");
// The real GPU: under software GL the switch to the flat map takes over 30 s.
const browser = await launch({ gpu: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = collectErrors(page);
const failures: string[] = [];
const check = (label: string, ok: boolean, value: unknown) => {
  log(label, value);
  if (!ok) failures.push(label);
};

await openMap(page, 4000);
await page.evaluate(() => {
  window.__settings.getState().resetSettings();
  window.__settings.getState().setSetting("idleSpin", false);
  window.__store.getState().setPanelOpen("news", false);
});

const pill = page.getByRole("group", { name: /^(målestok|scale)$/i });
const image = page.getByRole("img", { name: /^(målestok|scale):/i });
// The ruler itself, inside its track with "km".
const ruler = image.locator("> div > div").first();
const credits = page.getByRole("button", { name: /^(kreditering|credits)$/i });
const flipButton = pill.getByRole("button", { name: /lodret|vandret|upright|flat/i });
const resetButton = pill.getByRole("button", { name: /tilbage|put the scale bar back/i });
const mapDockButton = page.getByRole("button", { name: /^(kortet|the map)$/i });
const resetEnabled = async () => (await resetButton.getAttribute("aria-disabled")) !== "true";
/** The bar's left and bottom edges on screen. */
async function corner() {
  const b = await pill.boundingBox();
  return b && { left: Math.round(b.x), bottom: Math.round(b.y + b.height) };
}

type Camera = Pick<MapState, "center" | "altitude">;

const moveCamera = (camera: Camera) =>
  page.evaluate(
    (camera) =>
      window.__store.setState({ ...camera, flickVelocity: { x: 0, y: 0 }, returnTo: null }),
    camera,
  );

const place = () => page.evaluate(() => window.__store.getState().scaleBar);

/** Km per pixel where the bar is and the way it lies, as lib/map/mapScale.ts makes it. */
const expectedKmPerPx = () =>
  page.evaluate(() => {
    const s = window.__store.getState();
    const app = window.__app;
    const y = app.scaleBarScreenY(s.scaleBar.offset, innerHeight);
    const lat = app.latAtScreenY(s.center.lat, s.altitude, innerHeight, y);
    return app.kmPerPixel(s.altitude, innerHeight, lat, app.easedMorph(s), s.scaleBar.vertical);
  });

/** The ruler's km and length, against what lib/map/mapScale.ts makes of the camera. */
async function measure(label: string) {
  const name = (await image.getAttribute("aria-label")) ?? "";
  const km = Number(name.replace(/[^\d,]/g, "").replace(",", "."));
  const { vertical } = await place();
  const box = await ruler.boundingBox();
  const lengthPx = (vertical ? box?.height : box?.width) ?? 0;
  const kmPerPx = await expectedKmPerPx();
  const expected = await page.evaluate((k) => {
    const { theme, SCALE_BAR_WIDE_SCREEN_PX, scaleBarLength } = window.__app;
    const wide = innerWidth >= SCALE_BAR_WIDE_SCREEN_PX;
    return scaleBarLength(k, wide ? theme.scaleBarPx.maxLength : theme.scaleBarPx.maxLengthNarrow);
  }, kmPerPx);
  check(
    `${label}: ${name}, ${lengthPx.toFixed(1)} px`,
    km === expected.km && Math.abs(lengthPx - expected.widthPx) < 1.5,
    `expected ${expected.km} km, ${expected.widthPx.toFixed(1)} px`,
  );
  return kmPerPx;
}

/** The bar and another element don't overlap. */
async function clearOf(label: string, other: ReturnType<typeof page.locator>) {
  const a = await pill.boundingBox();
  const b = await other.boundingBox();
  const overlap =
    !!a &&
    !!b &&
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height;
  check(`clear of ${label}`, !overlap, overlap ? "overlaps" : "clear");
}

/** A point on the bar away from its buttons: on the ruler's start. */
async function grabPoint() {
  const box = await ruler.boundingBox();
  if (!box) throw new Error("no ruler");
  return { x: box.x + 4, y: box.y + box.height - 4 };
}

/** Drags the bar by (dx, dy) with the mouse, in small steps like a finger. */
async function dragBar(dx: number, dy: number) {
  const from = await grabPoint();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
}

async function shot(name: string, camera?: Camera | null, settleMs = 1200) {
  if (camera) await moveCamera(camera);
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log(name, "saved");
}

// Off by default, and the last switch in the left dock.
check("hidden by default", !(await pill.isVisible()), await pill.isVisible());
await page.evaluate(() => window.__store.getState().setDockOpen("left", true));
await page.waitForTimeout(600);
const lastSwitch = page.locator("#dock-left [role=switch]").last();
const lastName = (await lastSwitch.getAttribute("aria-label")) ?? "";
check("last in the left dock", /målestok|scale bar/i.test(lastName), lastName);
await lastSwitch.click();
await page.waitForTimeout(600);
check("on after a tap", await pill.isVisible(), await pill.isVisible());
check(
  "the reset button shows, dimmed, in its corner",
  (await resetButton.isVisible()) && !(await resetEnabled()),
  await resetButton.getAttribute("aria-disabled"),
);
const flatCorner = await corner();
check(
  "lying flat right of the © button",
  flatCorner?.left === 72 && flatCorner.bottom === 704,
  flatCorner,
);

// The flip button moves it between its two corners: upright above the © button.
await flipButton.click();
await page.waitForTimeout(400);
const uprightCorner = await corner();
check(
  "upright above the © button",
  uprightCorner?.left === 16 && uprightCorner.bottom === 648,
  uprightCorner,
);
check("the reset button still dimmed there", !(await resetEnabled()), "");
await clearOf("© button, upright", credits);
await clearOf("the left dock's icon, upright", mapDockButton);
await shot("upright-corner", null, 300);
await flipButton.click();
await page.waitForTimeout(400);
check(
  "and back right of it",
  JSON.stringify(await corner()) === JSON.stringify(flatCorner),
  await corner(),
);
await shot("dock-left");
await page.evaluate(() => window.__store.getState().setDockOpen("left", false));

await shot("globe-default", { center: { lat: 56, lng: 10 }, altitude: 2 });
await measure("globe default");
await clearOf("© button", credits);
await clearOf("zoom pill", page.getByRole("group", { name: "Zoom" }));
await shot("globe-far", { center: { lat: 56, lng: 10 }, altitude: 4 });
await measure("globe far");
await shot("globe-near", { center: { lat: 56, lng: 10 }, altitude: 0.3 });
await measure("globe near");

// A tap or a drag on the bar stays on it, as on a button: the idle spin only stops for
// a touch on the map itself (sceneTouchAt). A tap on the map above it, for contrast, does.
const sceneTouchAt = () => page.evaluate(() => window.__store.getState().sceneTouchAt);
const beforeTap = await sceneTouchAt();
const grab = await grabPoint();
await page.mouse.click(grab.x, grab.y);
await page.waitForTimeout(300);
check(
  "a tap on it leaves the spin alone",
  (await sceneTouchAt()) === beforeTap,
  await sceneTouchAt(),
);
await dragBar(200, -150);
const dragged = await place();
check(
  "a drag moves it",
  Math.abs(dragged.offset.x - 200) < 2 && Math.abs(dragged.offset.y + 150) < 2,
  dragged.offset,
);
check("a drag leaves the spin alone", (await sceneTouchAt()) === beforeTap, await sceneTouchAt());
check("the reset button works once moved", await resetEnabled(), "");
await shot("globe-dragged");
await measure("globe, dragged: still the screen centre");

// The mouse wheel over it zooms the map, as beside it, and leaves the spin alone too.
const altitude = () => page.evaluate(() => window.__store.getState().altitude);
const beforeWheel = await altitude();
const over = await grabPoint();
await page.mouse.move(over.x, over.y);
await page.mouse.wheel(0, 200);
await page.waitForTimeout(300);
const afterWheel = await altitude();
check("the wheel over it zooms out", afterWheel > beforeWheel * 1.1, { beforeWheel, afterWheel });
await page.mouse.wheel(0, -200);
await page.waitForTimeout(300);
check(
  "and back in",
  Math.abs((await altitude()) - beforeWheel) < beforeWheel * 0.01,
  await altitude(),
);
check(
  "the wheel leaves the spin alone",
  (await sceneTouchAt()) === beforeTap,
  await sceneTouchAt(),
);
const box = await pill.boundingBox();
if (box) await page.mouse.click(box.x + box.width / 2, box.y - 40);
await page.waitForTimeout(300);
check(
  "a tap on the map above it stops the spin",
  (await sceneTouchAt()) > beforeTap,
  await sceneTouchAt(),
);

// Kept on screen, however far it's dragged.
await dragBar(3000, -3000);
const far = await pill.boundingBox();
check(
  "kept inside the margins",
  !!far && far.y >= 15.5 && far.x + far.width <= 1280 - 15.5,
  far && { right: far.x + far.width, top: far.y },
);
// Drawn under the other controls, its buttons can end up under one up there: dragged
// out again, they're free.
await dragBar(-500, 300);
await resetButton.click();
await page.waitForTimeout(500);
check("the reset button puts it back", (await place()).offset.x === 0, await place());
check("and is dimmed again", !(await resetEnabled()), "");

await page.evaluate(() => window.__store.getState().setPanelOpen("news", true));
await shot("news-open", null, 1500);
await clearOf("© button, news open", credits);
await clearOf("zoom pill, news open", page.getByRole("group", { name: "Zoom" }));

await page.evaluate(() => {
  window.__store.getState().setPanelOpen("news", false);
  window.__store.getState().toggleView();
});
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await shot("flat-equator", { center: { lat: 0, lng: 10 }, altitude: 0.5 });
await measure("flat equator");
await shot("flat-denmark", { center: { lat: 56, lng: 10 }, altitude: 0.5 });
const atCorner = await measure("flat 56° N, in its corner");
await shot("flat-near", { center: { lat: 56, lng: 10 }, altitude: 0.15 });
await measure("flat near");

// On the flat map it measures where it lies: further north, fewer km per pixel.
await moveCamera({ center: { lat: 56, lng: 10 }, altitude: 0.5 });
await page.waitForTimeout(500);
await dragBar(300, -500);
await shot("flat-dragged-north");
const north = await measure("flat, dragged north");
check("fewer km per pixel further north", north < atCorner, { atCorner, north });

// Upright it measures north–south: the same wherever it is. Away from its corner it
// turns about the flip button, which stays under the finger.
const flipBefore = await flipButton.boundingBox();
await flipButton.click();
await page.waitForTimeout(500);
const flipAfter = await flipButton.boundingBox();
check("the flip button stands it upright", (await place()).vertical, await place());
check(
  "turning about the flip button",
  !!flipBefore &&
    !!flipAfter &&
    Math.abs(flipBefore.x + flipBefore.width / 2 - (flipAfter.x + flipAfter.width / 2)) < 1.5 &&
    Math.abs(flipBefore.y + flipBefore.height / 2 - (flipAfter.y + flipAfter.height / 2)) < 1.5,
  { flipBefore, flipAfter },
);
await shot("flat-upright");
const upright = await measure("flat, upright");
await dragBar(0, 250);
const uprightLower = await measure("flat, upright, dragged south");
check("upright, the same everywhere", Math.abs(upright - uprightLower) < 1e-9, {
  upright,
  uprightLower,
});
await resetButton.click();
await page.waitForTimeout(400);
const uprightReset = await place();
check(
  "the reset button puts it in its upright corner",
  uprightReset.vertical && uprightReset.offset.x === 0 && uprightReset.offset.y === 0,
  uprightReset,
);
await flipButton.click();
await page.waitForTimeout(400);
check("and lays it flat again", !(await place()).vertical, await place());

// The idle reset puts it back, and so does switching it off.
await flipButton.click();
await page.evaluate(() => window.__store.getState().resetView());
await page.waitForTimeout(400);
const afterIdle = await place();
check("the idle reset puts it back", afterIdle.offset.x === 0 && !afterIdle.vertical, afterIdle);
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await dragBar(150, -100);
await page.evaluate(() => window.__settings.getState().setSetting("scaleBar", false));
await page.waitForTimeout(600);
check("hidden when off", !(await pill.isVisible()), await pill.isVisible());
check("and back in its corner", (await place()).offset.x === 0, await place());

// On the kiosk's screen: the longest ruler and the body text size, still clear of the
// zoom pill with the news drawer open, and upright clear of the left dock's icon.
await page.setViewportSize({ width: 1920, height: 1080 });
await page.evaluate(() => {
  window.__settings.getState().setSetting("scaleBar", true);
  window.__store.getState().resetView();
});
await waitForSwitch(page).catch(() => log("switch", "timed out"));
await page.waitForTimeout(1500);
await measure("1920, globe");
await clearOf("zoom pill, 1920, news open", page.getByRole("group", { name: "Zoom" }));
await shot("wide-news-open", null, 300);
await page.evaluate(() => window.__store.getState().setPanelOpen("news", false));
await page.waitForTimeout(800);
await flipButton.click();
await page.waitForTimeout(400);
await clearOf("the left dock's icon, 1920, upright", mapDockButton);
await shot("wide-upright", null, 300);

// Upright it's as tall as its ruler: zooming changes its height, its buttons stay put.
const tallBox = await pill.boundingBox();
const tallFlip = await flipButton.boundingBox();
const tallRuler = await ruler.boundingBox();
const zoomedTo = await page.evaluate(() => {
  // A zoom that gives a clearly shorter ruler: 0.45 of the room instead of the most.
  const s = window.__store.getState();
  window.__store.setState({ altitude: s.altitude * 1.9, flickVelocity: { x: 0, y: 0 } });
  return window.__store.getState().altitude;
});
await page.waitForTimeout(600);
await shot("wide-upright-short", null, 300);
await measure(`1920, upright, altitude ${zoomedTo.toFixed(2)}`);
const shortBox = await pill.boundingBox();
const shortFlip = await flipButton.boundingBox();
const shortRuler = await ruler.boundingBox();
check(
  "upright, the bar follows its ruler's length",
  !!tallBox &&
    !!shortBox &&
    !!tallRuler &&
    !!shortRuler &&
    Math.abs(tallBox.height - shortBox.height - (tallRuler.height - shortRuler.height)) < 1,
  { tall: tallBox?.height, short: shortBox?.height },
);
check(
  "and its buttons stay put",
  !!tallFlip && !!shortFlip && Math.abs(tallFlip.y - shortFlip.y) < 0.5,
  { tall: tallFlip?.y, short: shortFlip?.y },
);

log("errors", errors.length ? errors : "none");
log("failures", failures.length ? failures : "none");
await browser.close();
if (errors.length || failures.length) process.exit(1);
