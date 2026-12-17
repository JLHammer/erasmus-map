// Opens the map, screenshots the globe, switches to 2D (mid-unfold and done), and
// checks that it got there without console errors or warnings.
import {
  check,
  checkThat,
  collectErrors,
  finish,
  launch,
  openMap,
  outDir,
  switchToggle,
  viewToggle,
  waitForSwitch,
} from "./common.ts";

const OUT = outDir("smoke");
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const logs = collectErrors(page, { warnings: true });
await openMap(page, 4000);
await page.screenshot({ path: `${OUT}/1-globe.png` });

await switchToggle(viewToggle(page));
await page.waitForTimeout(1400);
await page.screenshot({ path: `${OUT}/2-switching.png` });
await waitForSwitch(page);
await page.screenshot({ path: `${OUT}/3-flat.png` });
check("on the flat map", (await page.evaluate(() => window.__store.getState().view)) === "flat");

checkThat("no console errors or warnings", logs, []);
console.log(`Screenshots in ${OUT}`);
await finish(browser);
