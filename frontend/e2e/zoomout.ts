// The flat map fully zoomed out (lib/camera/zoom.ts, flatMaxAltitude): the map's full
// width fits the screen. On a 16:9 screen the whole world shows, centred, with bands
// above and below, and a drag doesn't move it. On a wider screen the poles are
// trimmed, and a drag moves it up or down but not sideways. Saves a screenshot of each.
import {
  collectErrors,
  launch,
  log,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("zoomout");
const browser = await launch();
for (const [name, width, height] of [
  ["16x9", 1920, 1080],
  ["wide", 1920, 800],
] as const) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  const errors = collectErrors(page);
  await openMap(page, 4000);
  await switchToggle(viewToggle(page));
  await waitForSwitch(page);
  await page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => {
    const s = window.__store.getState();
    return { center: s.center, altitude: s.altitude, centralMeridian: s.centralMeridian };
  });
  await page.screenshot({ path: `${OUT}/${name}.png` });
  // A drag fully zoomed out: the map should stay centred.
  await page.mouse.down();
  await page.mouse.move(width / 2 + 300, height / 2 - 200, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => {
    const s = window.__store.getState();
    return { center: s.center, altitude: s.altitude, centralMeridian: s.centralMeridian };
  });
  log(`${name} before`, before);
  log(`${name} after drag`, after);
  log(`${name} errors`, errors);
}
await browser.close();
